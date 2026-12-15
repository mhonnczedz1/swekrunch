import { Profiler, createRef } from 'react';
import type { ReactElement } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { actorSlot } from '../core/depth.ts';
import { hopHeight, hopPoint } from '../core/hop.ts';
import { fmt, project } from '../core/project.ts';
import { cachedRender, render } from '../core/render.ts';
import { FIXTURES } from '../testing/fixtures.ts';
import { DARK, LIGHT, THEMES } from '../themes/index.ts';
import type { Item, Scene, ThemeName } from '../core/types.ts';
import { VoxelBackdrop, VoxelScene, useDocumentTheme, useVoxelRender } from './index.ts';
import type { VoxelSceneHandle, VoxelSceneProps } from './index.ts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const finish = FIXTURES.find((f) => f.name === 'finish')!.build({ port: LIGHT, ref: LIGHT }).scene;
const finishScene = (): Scene => ({ ...finish, items: finish.items.filter((it) => it.t !== 'robot') });

let container: HTMLElement;
let root: Root | null;
beforeEach(() => {
  document.body.innerHTML = '';
  delete document.documentElement.dataset.theme;
  container = document.createElement('div');
  document.body.append(container);
  root = null;
});
afterEach(() => {
  if (root) act(() => root!.unmount());
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const mount = (el: ReactElement): void => {
  root = createRoot(container);
  act(() => root!.render(el));
};
const svgOf = (): SVGSVGElement => container.querySelector('svg')!;
const actorG = (id = 'swek'): SVGGElement => container.querySelector(`g[data-actor="${id}"]`)!;
const dataKs = (): Element[] => Array.from(svgOf().children).filter((c) => c.matches('g[data-k]'));
const slotOf = (g: Element): number => Array.from(svgOf().children).slice(0, Array.from(svgOf().children).indexOf(g)).filter((c) => c.matches('g[data-k]')).length;

function setup(props: Partial<VoxelSceneProps> = {}, scene = finishScene()): { handle: React.RefObject<VoxelSceneHandle | null>; scene: Scene } {
  const handle = createRef<VoxelSceneHandle>();
  mount(<VoxelScene scene={scene} theme="light" actors={[{ id: 'swek', at: [2, 1, 2] }]} ref={handle} {...props} />);
  return { handle, scene };
}

describe('server and mount', () => {
  it('renders an empty svg with the light viewBox on the server', () => {
    const scene = finishScene();
    const html = renderToString(<VoxelScene scene={scene} theme="light" />);
    expect(html).toContain('<svg');
    expect(html).toContain('data-rendered="false"');
    expect(html).toContain(`viewBox="${render(scene, THEMES.light).viewBoxAttr}"`);
    expect(html).not.toContain('<polygon');
  });

  it('draws one data-k group per item and one shared defs element', () => {
    const scene = finishScene();
    setup({ actors: [] }, scene);
    const second = document.createElement('div');
    document.body.append(second);
    const root2 = createRoot(second);
    act(() => root2.render(<VoxelScene scene={scene} theme="light" />));
    expect(dataKs()).toHaveLength(scene.items.length);
    expect(svgOf().dataset.rendered).toBe('true');
    expect(document.querySelectorAll('#swk-voxel-defs')).toHaveLength(1);
    act(() => root2.unmount());
  });

  it('shares the render cache with useVoxelRender', () => {
    const scene = finishScene();
    let got: unknown;
    function Probe(): null {
      got = useVoxelRender(scene, 'light');
      return null;
    }
    mount(<><VoxelScene scene={scene} theme="light" /><Probe /></>);
    expect(got).toBe(cachedRender(scene, THEMES.light));
  });

  it('sets role and label, or aria-hidden', () => {
    setup({ label: 'Hash Maps island' });
    expect(svgOf().getAttribute('role')).toBe('img');
    expect(svgOf().getAttribute('aria-label')).toBe('Hash Maps island');
    act(() => root!.unmount());
    root = null;
    container.innerHTML = '';
    setup({ label: undefined });
    expect(svgOf().getAttribute('aria-hidden')).toBe('true');
    expect(svgOf().hasAttribute('role')).toBe(false);
  });
});

describe('dark hydration', () => {
  it('never commits light markup on a dark page', async () => {
    document.documentElement.dataset.theme = 'dark';
    const scene = finishScene();
    function Page(): ReactElement {
      return <VoxelScene scene={scene} theme={useDocumentTheme()} />;
    }
    container.innerHTML = renderToString(<Page />);
    const lightMarkup = render(scene, THEMES.light).markup;
    const darkMarkup = render(scene, THEMES.dark).markup;
    const fills = (s: string): Set<string> => new Set(s.match(/fill="#[0-9a-f]+"/gi) ?? []);
    const darkFills = fills(darkMarkup);
    const lightOnly = [...fills(lightMarkup)].filter((f) => !darkFills.has(f));
    expect(lightOnly.length).toBeGreaterThan(0);
    const seen: string[] = [];
    const observer = new MutationObserver((records) => {
      for (const r of records) for (const n of Array.from(r.addedNodes)) seen.push((n as Element).outerHTML ?? n.textContent ?? '');
    });
    observer.observe(container, { subtree: true, childList: true, attributes: true });
    const onRecoverableError = vi.fn();
    await act(async () => {
      root = hydrateRoot(container, <Page />, { onRecoverableError });
    });
    await Promise.resolve();
    observer.disconnect();
    expect(seen.length).toBeGreaterThan(0);
    for (const html of seen) for (const f of lightOnly) expect(html).not.toContain(f);
    expect(svgOf().getAttribute('viewBox')).toBe(render(scene, THEMES.dark).viewBoxAttr);
    const scratch = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    scratch.innerHTML = darkMarkup;
    expect(svgOf().innerHTML).toBe(scratch.innerHTML);
    expect(onRecoverableError).not.toHaveBeenCalled();
  });
});

describe('actors', () => {
  it('slots the actor by depth with a rounded transform', () => {
    const { scene } = setup();
    const keys = render(scene, THEMES.light).keys;
    expect(slotOf(actorG())).toBe(actorSlot(keys, [2, 1, 2]));
    const [px, py] = project(2, 1, 2, scene.u);
    expect(actorG().getAttribute('transform')).toBe(`translate(${fmt(px)},${fmt(py)})`);
  });

  it('adds no renders for handle placeActor calls', () => {
    let renders = 0;
    const handle = createRef<VoxelSceneHandle>();
    const scene = finishScene();
    mount(
      <Profiler id="s" onRender={() => renders++}>
        <VoxelScene scene={scene} theme="light" actors={[{ id: 'swek', at: [2, 1, 2] }]} ref={handle} />
      </Profiler>,
    );
    const before = renders;
    for (let i = 0; i < 10; i++) handle.current!.placeActor('swek', [i % 3, 1, 2]);
    expect(renders).toBe(before);
    expect(handle.current!.getActor('swek')).toEqual([0, 1, 2]);
  });

  it('keeps a moved actor when an equal actors array arrives, and moves it for a changed at', () => {
    const scene = finishScene();
    const handle = createRef<VoxelSceneHandle>();
    const el = (at: [number, number, number]): ReactElement => (
      <VoxelScene scene={scene} theme="light" actors={[{ id: 'swek', at }]} ref={handle} />
    );
    mount(el([2, 1, 2]));
    act(() => handle.current!.placeActor('swek', [0, 1, 3]));
    act(() => root!.render(el([2, 1, 2])));
    expect(handle.current!.getActor('swek')).toEqual([0, 1, 3]);
    act(() => root!.render(el([1, 1, 2])));
    expect(handle.current!.getActor('swek')).toEqual([1, 1, 2]);
  });
});

describe('moveActor', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  });
  const frameT = (ms: number, dur: number): number => (Math.floor(ms / 16) * 16) / dur;

  it('squashes late in the hop and lands exactly on the target', async () => {
    const { handle } = setup();
    const p = handle.current!.moveActor('swek', [0, 1, 3], { durationMs: 480 });
    act(() => void vi.advanceTimersByTime(450));
    expect(actorG().getAttribute('transform')).toContain('scale(');
    act(() => void vi.advanceTimersByTime(30));
    await expect(p).resolves.toBe('done');
    expect(handle.current!.getActor('swek')).toEqual([0, 1, 3]);
    expect(actorG().getAttribute('transform')).not.toContain('scale');
  });

  it('never draws the actor earlier among its siblings mid-hop (Review focus 3)', () => {
    const items: Item[] = [];
    for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) items.push({ x, y, z: 0, t: 'base' });
    for (let z = 1; z <= 6; z++) items.push({ x: 1, y: 1, z, t: 'floor' });
    const scene: Scene = { items, u: 40 };
    const handle = createRef<VoxelSceneHandle>();
    mount(<VoxelScene scene={scene} theme="light" actors={[{ id: 'swek', at: [0, 0, 1] }]} ref={handle} />);
    void handle.current!.moveActor('swek', [2, 2, 1], { durationMs: 480 });
    let last = slotOf(actorG());
    for (let i = 0; i < 31; i++) {
      act(() => void vi.advanceTimersByTime(16));
      const now = slotOf(actorG());
      expect(now).toBeGreaterThanOrEqual(last);
      last = now;
    }
    const floors = items.filter((it) => it.t === 'floor');
    const keys = render(scene, THEMES.light).keys;
    // After floors 1 and 2 (keys 3.001, 4.002), before floor 3 (5.003).
    expect(keys.filter((k) => k < 5.0015).length).toBe(slotOf(actorG()));
    expect(floors).toHaveLength(6);
  });

  it('interrupts a move from its live position', async () => {
    const { handle } = setup();
    const from = handle.current!.getActor('swek')!;
    const first = handle.current!.moveActor('swek', [0, 1, 3], { durationMs: 480 });
    act(() => void vi.advanceTimersByTime(200));
    const second = handle.current!.moveActor('swek', [2, 1, 2], { durationMs: 480 });
    await expect(first).resolves.toBe('interrupted');
    const live = hopPoint(from, [0, 1, 3], frameT(200, 480), hopHeight(from, [0, 1, 3]));
    const got = handle.current!.getActor('swek')!;
    live.forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));
    act(() => void vi.advanceTimersByTime(500));
    await expect(second).resolves.toBe('done');
    expect(handle.current!.getActor('swek')).toEqual([2, 1, 2]);
  });

  it('places at once for reduced motion without a frame', async () => {
    const { handle } = setup();
    const spy = vi.spyOn(globalThis, 'requestAnimationFrame');
    await expect(handle.current!.moveActor('swek', [0, 1, 3], { durationMs: 480, reducedMotion: true })).resolves.toBe('done');
    expect(spy).not.toHaveBeenCalled();
    expect(handle.current!.getActor('swek')).toEqual([0, 1, 3]);
  });

  it('follows a theme change mid-move and still lands', async () => {
    const scene = finishScene();
    const handle = createRef<VoxelSceneHandle>();
    const el = (theme: ThemeName): ReactElement => (
      <VoxelScene scene={scene} theme={theme} actors={[{ id: 'swek', at: [2, 1, 2] }]} ref={handle} />
    );
    mount(el('light'));
    const p = handle.current!.moveActor('swek', [0, 1, 3], { durationMs: 480 });
    act(() => void vi.advanceTimersByTime(160));
    act(() => root!.render(el('dark')));
    expect(actorG().innerHTML).toContain(DARK.robot.top);
    act(() => void vi.advanceTimersByTime(400));
    await expect(p).resolves.toBe('done');
    expect(handle.current!.getActor('swek')).toEqual([0, 1, 3]);
    expect(actorG().innerHTML).toContain(DARK.robot.top);
  });

  it('resolves interrupted on unmount and runs no more frames', async () => {
    const { handle } = setup();
    const cancel = vi.spyOn(globalThis, 'cancelAnimationFrame');
    const p = handle.current!.moveActor('swek', [0, 1, 3], { durationMs: 480 });
    act(() => void vi.advanceTimersByTime(100));
    act(() => root!.unmount());
    root = null;
    await expect(p).resolves.toBe('interrupted');
    expect(cancel).toHaveBeenCalled();
    const at = handle.current?.getActor('swek');
    vi.advanceTimersByTime(500);
    expect(handle.current?.getActor('swek')).toEqual(at);
  });
});

describe('VoxelBackdrop', () => {
  it('renders nothing in light mode or on the server', () => {
    expect(renderToString(<VoxelBackdrop theme="dark" seed={3} />)).toBe('');
    mount(<VoxelBackdrop theme="light" seed={3} />);
    expect(container.innerHTML).toBe('');
  });

  it('renders the sky and skyline in dark mode, with the defs', () => {
    mount(<VoxelBackdrop theme="dark" seed={3} moon className="bd" />);
    expect(container.querySelector('div.bd svg.sky')).not.toBeNull();
    expect(container.querySelector('svg.skyline')).not.toBeNull();
    expect(document.getElementById('swk-voxel-defs')).not.toBeNull();
  });
});

