'use client';

import { useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { ReactElement } from 'react';
import { robot } from '../core/robot.ts';
import { squashTransform } from '../core/hop.ts';
import { ensureDefs } from '../dom/defs.ts';
import { THEMES } from '../themes/index.ts';
import type { Theme } from '../core/types.ts';
import { drawActor, interruptMove, moveActor } from './actor-motion.ts';
import type { ActorState, MotionContext } from './actor-motion.ts';
import { animateRiseIn } from './rise-in.ts';
import type { ActorSpec, RiseInOptions, VoxelSceneHandle, VoxelSceneProps } from './types.ts';
import { useMounted } from './use-mounted.ts';
import { useNearViewport } from './use-near-viewport.ts';
import { useVoxelRender } from './use-voxel-render.ts';

const NS = 'http://www.w3.org/2000/svg';

interface Controller {
  actors: Map<string, ActorState>;
  prev: readonly ActorSpec[];
  theme: Theme;
  u: number;
  svg: SVGSVGElement | null;
  /** A lazy scene that is not near: no markup, so moves and rises settle at once. */
  hidden: boolean;
  /** riseIn calls made before the markup is in the DOM. */
  queue: { ids: readonly string[]; opts: RiseInOptions; resolve(): void }[];
  ctx: MotionContext;
  handle: VoxelSceneHandle;
}

function makeGroup(c: Controller, id: string): SVGGElement {
  const g = document.createElementNS(NS, 'g') as SVGGElement;
  g.setAttribute('class', 'voxel-actor');
  g.setAttribute('data-actor', id);
  g.innerHTML = robot({ x: 0, y: 0, z: 0 }, c.u, c.theme.robot, () => {});
  return g;
}

/** Creates the actor's group in the svg when the state has none there, and draws it at its live position. */
function attach(c: Controller, state: ActorState, id: string): void {
  if (!c.svg) return;
  if (!state.g || state.g.parentNode !== c.svg) state.g = makeGroup(c, id);
  drawActor(state, c.ctx);
}

function createController(): Controller {
  const c = {
    actors: new Map<string, ActorState>(),
    prev: [] as readonly ActorSpec[],
    theme: THEMES.light,
    u: 1,
    svg: null as SVGSVGElement | null,
    hidden: false,
    queue: [] as Controller["queue"],
  } as Controller;
  c.ctx = { svg: () => c.svg, u: () => c.u };
  const stateOf = (id: string): ActorState => {
    let s = c.actors.get(id);
    if (!s) c.actors.set(id, (s = { g: null, at: [0, 0, 0], extra: '', run: null }));
    return s;
  };
  c.handle = {
    placeActor(id, at, pose) {
      const s = stateOf(id);
      interruptMove(s);
      s.at = at;
      s.extra = squashTransform(c.u, pose?.squash ?? 1);
      attach(c, s, id);
    },
    moveActor(id, to, opts) {
      const s = stateOf(id);
      if (c.hidden) {
        interruptMove(s);
        s.at = to;
        s.extra = '';
        return Promise.resolve('done');
      }
      attach(c, s, id);
      return moveActor(s, c.ctx, to, opts);
    },
    getActor: (id) => c.actors.get(id)?.at,
    riseIn(ids, opts) {
      if (c.hidden) return Promise.resolve();
      if (c.svg) return animateRiseIn(c.svg, ids, c.u, opts);
      return new Promise<void>((resolve) => c.queue.push({ ids, opts, resolve }));
    },
  };
  return c;
}

const sameSpecs = (a: ActorSpec | undefined, b: ActorSpec): boolean =>
  !!a && a.at[0] === b.at[0] && a.at[1] === b.at[1] && a.at[2] === b.at[2];

/** Renders a scene into an `<svg>` on the client and exposes a handle for placing and moving actors without React renders. */
export function VoxelScene(props: VoxelSceneProps): ReactElement {
  const { scene, theme, layers, actors, lazy, label, className, ref } = props;
  const result = useVoxelRender(scene, theme, layers);
  const isMounted = useMounted();
  const svgRef = useRef<SVGSVGElement>(null);
  const near = useNearViewport(svgRef, typeof lazy === 'object' ? lazy : {}, !!lazy);
  // A lazy scene far from the visible area keeps its viewBox but holds no markup.
  const mounted = isMounted && near;
  const ctlRef = useRef<Controller | null>(null);

  useImperativeHandle(ref, () => {
    ctlRef.current ??= createController();
    return ctlRef.current.handle;
  }, []);

  // Before paint: the shared defs, then the actors (React resets the svg's content when the markup changes).
  useLayoutEffect(() => {
    const c = (ctlRef.current ??= createController());
    c.theme = THEMES[theme];
    c.u = scene.u;
    c.svg = mounted ? svgRef.current : null;
    c.hidden = isMounted && !near;
    if (!mounted) {
      for (const state of c.actors.values()) state.g?.remove();
      svgRef.current?.replaceChildren();
      return;
    }
    ensureDefs();
    for (const [id, state] of c.actors) attach(c, state, id);
  }, [mounted, isMounted, near, result.markup, theme, scene.u]);

  // Actor props are compared by value: only a changed `at` places an actor, so a moved actor never snaps back.
  useLayoutEffect(() => {
    const c = (ctlRef.current ??= createController());
    const specs = actors ?? [];
    const prev = new Map(c.prev.map((s) => [s.id, s]));
    for (const spec of specs) {
      if (!sameSpecs(prev.get(spec.id), spec) || !c.actors.has(spec.id)) c.handle.placeActor(spec.id, spec.at);
      prev.delete(spec.id);
    }
    for (const id of prev.keys()) {
      const s = c.actors.get(id);
      if (s) {
        interruptMove(s);
        s.g?.remove();
        c.actors.delete(id);
      }
    }
    c.prev = specs;
  }, [actors, mounted, result.markup]);

  // After the markup and actors commit, still before paint: run the riseIn calls that came too early.
  useLayoutEffect(() => {
    const c = (ctlRef.current ??= createController());
    if (!mounted || !c.svg) return;
    const queued = c.queue.splice(0);
    for (const q of queued) void animateRiseIn(c.svg, q.ids, c.u, q.opts).then(q.resolve);
  }, [mounted, result.markup]);

  useLayoutEffect(() => {
    const c = (ctlRef.current ??= createController());
    return () => {
      for (const s of c.actors.values()) interruptMove(s);
      for (const q of c.queue.splice(0)) q.resolve();
    };
  }, []);

  const a11y = label ? { role: 'img' as const, 'aria-label': label } : { 'aria-hidden': true as const };
  return (
    <svg
      ref={svgRef}
      className={className}
      viewBox={result.viewBoxAttr}
      data-rendered={mounted ? 'true' : 'false'}
      {...a11y}
      dangerouslySetInnerHTML={mounted ? { __html: result.markup } : undefined}
    />
  );
}

