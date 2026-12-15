'use client';

import { useLayoutEffect, useMemo, useRef } from 'react';
import type { ReactElement } from 'react';
import { SPECIAL_KEYS, STYLE_KEYS } from '../core/types.ts';
import type { ItemType, Scene, ThemeName, Vec3 } from '../core/types.ts';
import { FIXTURES } from '../testing/fixtures.ts';
import { THEMES } from '../themes/index.ts';
import { VoxelBackdrop, VoxelScene, useDocumentTheme } from '../react/index.ts';
import type { RiseInOptions, VoxelSceneHandle } from '../react/index.ts';

export type LabView = 'gallery' | 'path' | 'hop' | 'rise';
export interface EngineLabProps {
  view: LabView;
  islands: number;
  scroller: boolean;
}

/** The lab's own timings, until design-system motion tokens replace them (voxel-engine Task 9). */
const LAB_MOTION = {
  hopMs: 480,
  rise: { durationMs: 520, staggerMs: 60, fadeMs: 120, easing: 'cubic-bezier(.2, .8, .2, 1)' } satisfies RiseInOptions,
};

/** Style and special keys the themes fill in from another style (Rulings, 2), for the later visual review. */
const FALLBACKS: Record<ThemeName, readonly string[]> = { light: ['rust', 'bush', 'lamp'], dark: ['ghost'] };

const KEY_SCENES = new Map<ItemType, Scene>();
function sceneForKey(t: ItemType): Scene {
  let scene = KEY_SCENES.get(t);
  if (!scene) KEY_SCENES.set(t, (scene = { items: [{ x: 0, y: 0, z: 0, t }], u: 30, pad: 0.4 }));
  return scene;
}

const ISLANDS = FIXTURES.filter((f) => f.name.startsWith('island-'));
const SWEK: Vec3 = [1, 1, 3];

/** Island `index` in the given theme, with an ID on every item: `<island index>-<item index>`. */
function islandScene(index: number, theme: ThemeName): Scene {
  const fixture = ISLANDS[index % ISLANDS.length]!;
  const { scene } = fixture.build({ port: THEMES[theme], ref: THEMES[theme] });
  return { ...scene, items: scene.items.map((it, j) => ({ ...it, id: `${index}-${j}` })) };
}

const cellStyle = { display: 'inline-block', width: 150, margin: 8, textAlign: 'center' } as const;
const SVG_CSS = '.engine-lab-svg{display:block;width:100%;height:auto}';

function GalleryView({ theme }: { theme: ThemeName }): ReactElement {
  const fallbacks = FALLBACKS[theme];
  const cell = (attr: string, key: ItemType): ReactElement => {
    const fallback = fallbacks.includes(key);
    return (
      <div key={key} {...{ [attr]: key }} data-fallback={fallback ? 'true' : undefined} style={cellStyle}>
        <VoxelScene scene={sceneForKey(key)} theme={theme} className="engine-lab-svg" label={key} />
        <div>{key}{fallback ? ' (fallback)' : ''}</div>
      </div>
    );
  };
  return (
    <div style={{ position: 'relative' }}>
      <VoxelBackdrop theme={theme} seed={7} moon />
      {STYLE_KEYS.map((k) => cell('data-style-key', k))}
      {SPECIAL_KEYS.map((k) => cell('data-special-key', k))}
    </div>
  );
}

function PathView({ theme, islands, scroller }: { theme: ThemeName; islands: number; scroller: boolean }): ReactElement {
  const scrollRef = useRef<HTMLDivElement>(null);
  const scenes = useMemo(() => Array.from({ length: islands }, (_, i) => islandScene(i, theme)), [islands, theme]);
  const mid = Math.floor(islands / 2);
  const list = scenes.map((scene, i) => (
    <div key={i} data-island={i} style={{ padding: 12, width: 260, margin: '0 auto' }}>
      <VoxelScene
        scene={scene}
        theme={theme}
        lazy={scroller ? { root: scrollRef } : true}
        actors={i === mid ? [{ id: 'swek', at: SWEK }] : undefined}
        label={`Island ${i}`}
        className="engine-lab-svg"
      />
    </div>
  ));
  return scroller ? (
    <div ref={scrollRef} data-scroller style={{ overflow: 'auto', height: '70vh' }}>{list}</div>
  ) : (
    <div>{list}</div>
  );
}

/** Item IDs that exist in both themes, so the rise runs once whatever the theme. */
const RISE_IDS = ['0-3', '0-8', '0-12'];
const HOP_FROM: Vec3 = [0, 1, 3];
const HOP_TO: Vec3 = [2, 1, 2];

function HopView({ theme }: { theme: ThemeName }): ReactElement {
  const handle = useRef<VoxelSceneHandle>(null);
  const scene = useMemo(() => islandScene(0, theme), [theme]);
  return (
    <div data-hop-target={HOP_TO.join(',')}>
      <div style={{ width: 260 }}>
        <VoxelScene scene={scene} theme={theme} actors={[{ id: 'swek', at: HOP_FROM }]} ref={handle} label="Hop island" className="engine-lab-svg" />
      </div>
      <button type="button" onClick={() => void handle.current?.moveActor('swek', HOP_TO, { durationMs: LAB_MOTION.hopMs })}>
        Hop
      </button>
    </div>
  );
}

function RiseView({ theme }: { theme: ThemeName }): ReactElement {
  const handle = useRef<VoxelSceneHandle>(null);
  const scene = useMemo(() => islandScene(0, theme), [theme]);
  useLayoutEffect(() => {
    void handle.current?.riseIn(RISE_IDS, LAB_MOTION.rise);
  }, []);
  return (
    <div data-rise-ids={RISE_IDS.join(',')}>
      <div style={{ width: 260 }}>
        <VoxelScene scene={scene} theme={theme} ref={handle} label="Rise island" className="engine-lab-svg" />
      </div>
    </div>
  );
}

/** The dev-only host for the engine's e2e and performance checks. Never part of a production build. */
export function EngineLab({ view, islands, scroller }: EngineLabProps): ReactElement {
  const theme = useDocumentTheme();
  const rootRef = useRef<HTMLDivElement>(null);

  // Ready after mount and two frames, set on the element (not state) so it causes no render.
  useLayoutEffect(() => {
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        const el = rootRef.current;
        if (!el) return;
        el.dataset.mountMs = String(Math.round(performance.now()));
        el.dataset.ready = 'true';
      });
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, []);

  return (
    <div ref={rootRef} data-engine-lab data-view={view} style={{ paddingInline: 'var(--page-pad)' }}>
      <style>{SVG_CSS}</style>
      {view === 'gallery' && <GalleryView theme={theme} />}
      {view === 'path' && <PathView theme={theme} islands={islands} scroller={scroller} />}
      {view === 'hop' && <HopView theme={theme} />}
      {view === 'rise' && <RiseView theme={theme} />}
    </div>
  );
}
