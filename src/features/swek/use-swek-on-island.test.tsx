import { act, StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VoxelScene } from '@/engine/react';
import type { VoxelSceneHandle } from '@/engine/react';
import { buildPathModel, islandScene } from '@/features/path';
import type { BuildingState, PathModel, PathUnit, Vec3 } from '@/features/path';
import { fixtureContent, lessonsFixture, makeUnit, masteryFrom } from '@/features/path/testing/fixtures';
import { ev, resetFixtures } from '@/store/testing/fixtures';
import { IDLE_TIMING } from './idle-machine';
import { swekSpot } from './spot';
import type { SwekSpot } from './spot';
import { useSwekOnIsland } from './use-swek-on-island';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PERIOD = IDLE_TIMING.periodMs;
const HOP = 520;
const REST = IDLE_TIMING.restMs;

const done = (lesson: string) => ev('lesson.done', { lesson });
const step = (lesson: string) => ev('lesson.step', { lesson, stepId: 's1', stepKind: 'read' });

function hashMaps(theme: 'light' | 'dark' = 'light') {
  const model = buildPathModel(fixtureContent(), {
    lessons: lessonsFixture([done('hm-1'), done('hm-2'), step('hm-3')]),
    mastery: masteryFrom({ 'hm-1': { level: 2 }, 'hm-2': { level: 1 } }),
  });
  const scenes = model.units.map((u) => islandScene(u, theme));
  return { scene: scenes.find((s) => s.unitId === 'hash-maps')!, spot: swekSpot(model, scenes)! };
}

/** No events: he stands on a lot (z 1) in light and on dark scrap (z 2) in dark. */
function fresh(theme: 'light' | 'dark') {
  const model = buildPathModel(fixtureContent(), { lessons: lessonsFixture([]), mastery: masteryFrom({}) });
  const scenes = model.units.map((u) => islandScene(u, theme));
  return { scene: scenes.find((s) => s.unitId === 'arrays')!, spot: swekSpot(model, scenes)! };
}

const built = { kind: 'built', level: 1, due: false } as const;
function four(hereLesson: 'f-3' | 'f-4') {
  const states: BuildingState[] = hereLesson === 'f-3' ? [built, built, { kind: 'in-progress' }, { kind: 'not-started' }] : [built, built, built, { kind: 'in-progress' }];
  const unit: PathUnit = makeUnit(
    ['f-1', 'f-2', 'f-3', 'f-4'].map((id, i) => [id, states[i]!] as const),
    { id: 'four', here: true },
  );
  const model: PathModel = { courses: [], units: [unit], here: { unitId: 'four', lessonId: hereLesson } };
  const scene = islandScene(unit, 'light');
  return { scene, spot: swekSpot(model, [scene])! };
}

// A matchMedia stub whose answer the test can flip.
let reduced = false;
const mqListeners = new Set<() => void>();
function setReduced(value: boolean) {
  reduced = value;
  for (const l of [...mqListeners]) l();
}
let visibility: 'visible' | 'hidden' = 'visible';

let container: HTMLElement;
let root: Root | null;

type Scene = ReturnType<typeof hashMaps>['scene'];
let latest: { actors: readonly { id: string; at: Vec3 }[]; handle: () => VoxelSceneHandle | null } | null;

function Harness({ spot, scene, lazy = false }: { spot: SwekSpot | null; scene: Scene; lazy?: boolean }) {
  const { actors, sceneRef, sectionRef } = useSwekOnIsland(spot);
  useEffect(() => {
    latest = { actors, handle: () => sceneRef.current };
  });
  return (
    <section
      ref={(el) => {
        sectionRef.current = el;
        // The lazy island: its svg is culled (data-rendered="false") before the hook's effect runs.
        if (lazy) el?.querySelector('svg')?.setAttribute('data-rendered', 'false');
      }}
      id="island"
    >
      <VoxelScene scene={scene.scene as never} theme="light" actors={actors} ref={sceneRef} />
    </section>
  );
}

const actorAt = (): Vec3 | undefined => latest!.handle()?.getActor('swek');
const svg = () => container.querySelector('svg')!;
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

async function mount(spot: SwekSpot | null, scene: Scene, opts: { lazy?: boolean; strict?: boolean } = {}) {
  root = createRoot(container);
  const tree = <Harness spot={spot} scene={scene} lazy={opts.lazy} />;
  await act(async () => root!.render(opts.strict ? <StrictMode>{tree}</StrictMode> : tree));
  await advance(0);
}
async function rerender(spot: SwekSpot | null, scene: Scene) {
  await act(async () => root!.render(<Harness spot={spot} scene={scene} />));
  await advance(0);
}

beforeEach(() => {
  resetFixtures();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  vi.spyOn(Math, 'random').mockReturnValue(0);
  reduced = false;
  visibility = 'visible';
  mqListeners.clear();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return reduced && query.includes('reduce');
    },
    media: query,
    addEventListener: (_t: string, l: () => void) => mqListeners.add(l),
    removeEventListener: (_t: string, l: () => void) => mqListeners.delete(l),
  }));
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
  document.body.innerHTML = '';
  container = document.createElement('div');
  document.body.append(container);
  root = null;
  latest = null;
});
afterEach(() => {
  if (root) act(() => root!.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  Reflect.deleteProperty(document, 'visibilityState');
});

describe('useSwekOnIsland', () => {
  it('mounts one Swek at home', async () => {
    const { scene, spot } = hashMaps();
    await mount(spot, scene);
    expect(container.querySelectorAll('g[data-actor="swek"]')).toHaveLength(1);
    expect(actorAt()).toEqual(spot.home);
  });

  it('has no actors and starts nothing when the spot is null', async () => {
    const { scene } = hashMaps();
    await mount(null, scene);
    expect(latest!.actors).toEqual([]);
    expect(container.querySelector('g[data-actor="swek"]')).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('hops to a target after one period, rests, and hops home', async () => {
    const { scene, spot } = hashMaps();
    await mount(spot, scene);
    await advance(PERIOD + HOP + 100);
    expect(spot.targets).toContainEqual(actorAt());
    await advance(REST + HOP + 200);
    expect(actorAt()).toEqual(spot.home);
  });

  describe('review focus 3: pauses', () => {
    it('hiding the document mid-hop puts him home at once, and he restarts one period after it shows again', async () => {
      const { scene, spot } = hashMaps();
      await mount(spot, scene);
      await advance(PERIOD + 200);
      expect(actorAt()).not.toEqual(spot.home);
      visibility = 'hidden';
      await act(async () => document.dispatchEvent(new Event('visibilitychange')));
      expect(actorAt()).toEqual(spot.home);
      await advance(20000);
      expect(actorAt()).toEqual(spot.home);
      expect(vi.getTimerCount()).toBe(0);
      visibility = 'visible';
      await act(async () => document.dispatchEvent(new Event('visibilitychange')));
      await advance(PERIOD - 100);
      expect(actorAt()).toEqual(spot.home);
      await advance(300);
      expect(actorAt()).not.toEqual(spot.home);
    });

    it('a svg that is not rendered (offscreen) does the same', async () => {
      const { scene, spot } = hashMaps();
      await mount(spot, scene);
      await advance(PERIOD + 200);
      expect(actorAt()).not.toEqual(spot.home);
      await act(async () => svg().setAttribute('data-rendered', 'false'));
      await advance(0);
      expect(actorAt()).toEqual(spot.home);
      await advance(20000);
      expect(actorAt()).toEqual(spot.home);
      expect(vi.getTimerCount()).toBe(0);
      await act(async () => svg().setAttribute('data-rendered', 'true'));
      await advance(PERIOD + 200);
      expect(actorAt()).not.toEqual(spot.home);
    });

    it('turning reduced motion on mid-hop puts him home at once, with no change for 20 s', async () => {
      const { scene, spot } = hashMaps();
      await mount(spot, scene);
      await advance(PERIOD + 200);
      expect(actorAt()).not.toEqual(spot.home);
      await act(async () => setReduced(true));
      expect(actorAt()).toEqual(spot.home);
      await advance(20000);
      expect(actorAt()).toEqual(spot.home);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('starts paused when reduced motion is already on', async () => {
      reduced = true;
      const { scene, spot } = hashMaps();
      await mount(spot, scene);
      await advance(20000);
      expect(actorAt()).toEqual(spot.home);
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  it('goes quiet after 61 s with no input, and a keydown on window brings the hops back', async () => {
    const { scene, spot } = hashMaps();
    await mount(spot, scene);
    await advance(61000 + 2 * PERIOD);
    await advance(0);
    expect(actorAt()).toEqual(spot.home);
    expect(vi.getTimerCount()).toBe(0);
    await advance(10000);
    expect(actorAt()).toEqual(spot.home);
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' })));
    await advance(PERIOD - 100);
    expect(actorAt()).toEqual(spot.home);
    await advance(300);
    expect(actorAt()).not.toEqual(spot.home);
  });

  it('review focus 2: a new home on the same island keeps the first actors prop and hops there once', async () => {
    const first = four('f-3');
    const next = four('f-4');
    await mount(first.spot, first.scene);
    const firstActors = latest!.actors;
    expect(actorAt()).toEqual(first.spot.home);
    await rerender(next.spot, next.scene);
    expect(latest!.actors).toBe(firstActors);
    expect(container.querySelectorAll('g[data-actor="swek"]')).toHaveLength(1);
    const seen: string[] = [];
    for (let i = 0; i < 40; i++) {
      await advance(16);
      seen.push(String(actorAt()));
    }
    expect(new Set(seen).size).toBeGreaterThan(3);
    await advance(HOP);
    expect(actorAt()).toEqual(next.spot.home);
  });

  it('review focus 5: a new home for the same lesson (the dark top) is placed at once, with no frames between', async () => {
    const light = fresh('light');
    const dark = fresh('dark');
    expect(dark.spot.homeLessonId).toBe(light.spot.homeLessonId);
    expect(dark.spot.home).not.toEqual(light.spot.home);
    await mount(light.spot, light.scene);
    const frames = vi.spyOn(globalThis, 'requestAnimationFrame');
    await act(async () => root!.render(<Harness spot={dark.spot} scene={dark.scene} />));
    expect(actorAt()).toEqual(dark.spot.home);
    expect(frames).not.toHaveBeenCalled();
  });

  it('unmounting leaves no timers and removes every listener it added', async () => {
    const added: [object, string, unknown][] = [];
    const removed: [object, string, unknown][] = [];
    const track = (target: Window | Document) => {
      const add = target.addEventListener.bind(target);
      const remove = target.removeEventListener.bind(target);
      vi.spyOn(target, 'addEventListener').mockImplementation(((type: string, listener: unknown, opts?: unknown) => {
        added.push([target, type, listener]);
        return add(type, listener as EventListener, opts as AddEventListenerOptions);
      }) as never);
      vi.spyOn(target, 'removeEventListener').mockImplementation(((type: string, listener: unknown, opts?: unknown) => {
        removed.push([target, type, listener]);
        return remove(type, listener as EventListener, opts as EventListenerOptions);
      }) as never);
    };
    const { scene, spot } = hashMaps();
    track(window);
    track(document);
    await mount(spot, scene);
    await advance(PERIOD + 200);
    const mine = added.filter(([, type]) => ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart', 'scroll', 'visibilitychange'].includes(type));
    expect(mine.length).toBeGreaterThan(0);
    await act(async () => root!.unmount());
    root = null;
    for (const [target, type, listener] of mine) {
      expect(removed.some(([t, ty, l]) => t === target && ty === type && l === listener)).toBe(true);
    }
    expect(mqListeners.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  describe('disposal and start state', () => {
    it('unmounting before the first hop leaves no timers and no later placeActor or moveActor', async () => {
      const { scene, spot } = hashMaps();
      await mount(spot, scene);
      expect(vi.getTimerCount()).toBeGreaterThan(0);
      const handle = latest!.handle()!;
      const place = vi.spyOn(handle, 'placeActor');
      const move = vi.spyOn(handle, 'moveActor');
      await act(async () => root!.unmount());
      root = null;
      expect(vi.getTimerCount()).toBe(0);
      await advance(3 * PERIOD);
      expect(vi.getTimerCount()).toBe(0);
      expect(place).not.toHaveBeenCalled();
      expect(move).not.toHaveBeenCalled();
      expect(handle.getActor('swek')).toEqual(spot.home);
    });

    it('changing unit stops the old hopper: one Swek, one hop cycle', async () => {
      const a = four('f-3');
      const b = hashMaps();
      await mount(a.spot, a.scene);
      const timersBefore = vi.getTimerCount();
      await rerender(b.spot, b.scene);
      expect(container.querySelectorAll('g[data-actor="swek"]')).toHaveLength(1);
      expect(vi.getTimerCount()).toBe(timersBefore);
      const move = vi.spyOn(latest!.handle()!, 'moveActor');
      await advance(PERIOD + HOP + 100);
      expect(move).toHaveBeenCalledTimes(1);
      expect(b.spot.targets).toContainEqual(actorAt());
    });

    it('unmounting disconnects the mutation observer', async () => {
      const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect');
      const { scene, spot } = hashMaps();
      await mount(spot, scene);
      const handle = latest!.handle()!;
      const place = vi.spyOn(handle, 'placeActor');
      const svgEl = svg();
      disconnect.mockClear();
      await act(async () => root!.unmount());
      root = null;
      expect(disconnect).toHaveBeenCalled();
      svgEl.setAttribute('data-rendered', 'false');
      await advance(0);
      expect(place).not.toHaveBeenCalled();
    });

    it('starts paused when the tab is hidden: home, no timers, for 20 s', async () => {
      visibility = 'hidden';
      const { scene, spot } = hashMaps();
      await mount(spot, scene);
      await advance(20000);
      expect(actorAt()).toEqual(spot.home);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('starts paused on a lazy island whose svg is not rendered, and hops once it is', async () => {
      const { scene, spot } = hashMaps();
      await mount(spot, scene, { lazy: true });
      expect(svg().getAttribute('data-rendered')).toBe('false');
      await advance(20000);
      expect(actorAt()).toEqual(spot.home);
      expect(vi.getTimerCount()).toBe(0);
      await act(async () => svg().setAttribute('data-rendered', 'true'));
      await advance(PERIOD + 200);
      expect(actorAt()).not.toEqual(spot.home);
    });

    it('adds its interaction listeners passive and capturing, and removes them with capture', async () => {
      const add = vi.spyOn(window, 'addEventListener');
      const remove = vi.spyOn(window, 'removeEventListener');
      const { scene, spot } = hashMaps();
      await mount(spot, scene);
      const types = ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart', 'scroll'];
      const adds = add.mock.calls.filter(([type]) => types.includes(type));
      expect(adds.map(([type]) => type).sort()).toEqual([...types].sort());
      for (const [, , opts] of adds) expect(opts).toEqual({ passive: true, capture: true });
      await act(async () => root!.unmount());
      root = null;
      const removes = remove.mock.calls.filter(([type]) => types.includes(type));
      expect(removes.map(([type]) => type).sort()).toEqual([...types].sort());
      for (const [, , opts] of removes) expect(opts).toMatchObject({ capture: true });
    });

    it('under StrictMode: one Swek, one hop cycle, no timers after unmount', async () => {
      const { scene, spot } = hashMaps();
      await mount(spot, scene, { strict: true });
      expect(container.querySelectorAll('g[data-actor="swek"]')).toHaveLength(1);
      const move = vi.spyOn(latest!.handle()!, 'moveActor');
      await advance(PERIOD + HOP + 100);
      expect(move).toHaveBeenCalledTimes(1);
      expect(spot.targets).toContainEqual(actorAt());
      await act(async () => root!.unmount());
      root = null;
      expect(vi.getTimerCount()).toBe(0);
    });
  });
});
