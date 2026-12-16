import { StrictMode, act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PathHome, resetPathScroll } from './path-home';
import { buildPathModel, noMastery } from './model';
import { ev, resetFixtures } from '@/store/testing/fixtures';
import { Island } from './island';
import { islandScene } from './island-scene';
import { swekSpot } from '@/features/swek';
import { fixtureContent, lessonsFixture } from './testing/fixtures';
import type { PathModel } from './model';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const model = (): PathModel =>
  buildPathModel(fixtureContent(), { lessons: lessonsFixture([]), mastery: noMastery });

class Stub {
  observe(): void {}
  disconnect(): void {}
  unobserve(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}
const original = globalThis.IntersectionObserver;

let container: HTMLElement;
let root: Root | null;
let scrollIntoView: ReturnType<typeof vi.fn>;
let scrollTo: ReturnType<typeof vi.fn>;
let errors: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  document.body.innerHTML = '';
  globalThis.IntersectionObserver = Stub as unknown as typeof IntersectionObserver;
  container = document.createElement('div');
  document.body.append(container);
  root = null;
  resetPathScroll();
  scrollIntoView = vi.fn();
  scrollTo = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView as unknown as typeof Element.prototype.scrollIntoView;
  window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  act(() => root?.unmount());
  setScrollY(0);
  delete document.documentElement.dataset.theme;
  resetPathScroll();
  globalThis.IntersectionObserver = original;
  errors.mockRestore();
});

function setScrollY(y: number): void {
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
}

function mount(m: PathModel): void {
  root = createRoot(container);
  act(() => root!.render(<PathHome model={m} />));
}
const sections = (): HTMLElement[] => [...container.querySelectorAll<HTMLElement>('section[data-unit]')];

describe('PathHome', () => {
  it('renders units in order with banners and links', () => {
    mount(model());
    const ids = sections().map((s) => s.dataset.unit);
    expect(ids[0]).toBe('arrays');
    expect(ids).toHaveLength(7);
    expect(ids.at(-1)).toBe('sliding-window');
    const banners = [...container.querySelectorAll('[role="group"]')];
    expect(banners).toHaveLength(2);
    const parent = sections()[0]!.parentElement!;
    const kids = [...parent.children];
    expect(kids.indexOf(banners[0]!)).toBe(kids.indexOf(sections()[0]!) - 1);
    const twoPointers = container.querySelector('[data-unit="two-pointers"]')!;
    expect(twoPointers.previousElementSibling).toBe(banners[1]);
    expect(banners[0]!.getAttribute('aria-label')).toBe('Data Structures');
    expect(banners[0]!.textContent).toContain('Course 1 of 2');
    const links = container.querySelectorAll('[data-link]');
    expect(links).toHaveLength(5);
    for (const l of links) expect(l.getAttribute('aria-hidden')).toBe('true');
  });

  it('sets --zig per island', () => {
    mount(model());
    expect(sections().slice(0, 5).map((s) => s.style.getPropertyValue('--zig'))).toEqual(['0', '1', '0', '-1', '0']);
  });

  it('centers the here unit once, with no smooth behavior', () => {
    const m = model();
    mount(m);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.instances[0]).toBe(container.querySelector('[data-here="true"]'));
    expect(scrollIntoView.mock.calls[0]![0]).toEqual({ block: 'center' });
  });

  it('centers the last unit when nothing is up next', () => {
    const m = model();
    const units = m.units.map((u) => ({ ...u, here: false }));
    mount({ courses: m.courses.map((c) => ({ ...c, units: c.units.map((u) => units[u.index]!) })), units, here: null });
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.instances[0]).toBe(sections().at(-1));
  });

  it('restores the saved scroll on the next mount', () => {
    const m = model();
    mount(m);
    setScrollY(640);
    act(() => root!.unmount());
    root = null;
    scrollIntoView.mockClear();
    mount(m);
    expect(scrollTo).toHaveBeenCalledWith(0, 640);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('centers once when the model arrives after mount', () => {
    mount({ courses: [], units: [], here: null });
    expect(scrollIntoView).not.toHaveBeenCalled();
    act(() => root!.render(<PathHome model={model()} />));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    act(() => root!.render(<PathHome model={model()} />));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('does not save a 0 scroll when nothing was centered', () => {
    mount({ courses: [], units: [], here: null });
    act(() => root!.unmount());
    root = null;
    mount(model());
    expect(scrollTo).not.toHaveBeenCalled();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('survives StrictMode without saving an early scroll', () => {
    root = createRoot(container);
    act(() => root!.render(<StrictMode><PathHome model={model()} /></StrictMode>));
    act(() => root!.unmount());
    root = null;
    scrollIntoView.mockClear();
    mount(model());
    expect(scrollTo).not.toHaveBeenCalled();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('renders the sky and skyline in dark mode only', () => {
    mount(model());
    expect(container.querySelector('svg.sky')).toBeNull();
    expect(container.querySelector('svg.skyline')).toBeNull();
    act(() => root!.unmount());
    document.documentElement.dataset.theme = 'dark';
    mount(model());
    expect(container.querySelector('svg.sky')).not.toBeNull();
    expect(container.querySelector('svg.skyline')).not.toBeNull();
  });

  it('renders nothing for an empty model, without errors', () => {
    mount({ courses: [], units: [], here: null });
    expect(sections()).toHaveLength(0);
    expect(container.querySelectorAll('[role="group"]')).toHaveLength(0);
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
  });

  it('orders building buttons units bottom to top, lessons left to right', () => {
    const m = model();
    mount(m);
    const expected = m.units.flatMap((u) => u.lessons.map((l) => l.id));
    const got = [...container.querySelectorAll<HTMLElement>('button[data-lesson]')].map((b) => b.dataset.lesson);
    expect(got).toEqual(expected);
  });
});

describe('PathHome with Swek', () => {
  class Visible {
    private cb: IntersectionObserverCallback;
    constructor(cb: IntersectionObserverCallback) {
      this.cb = cb;
    }
    observe(el: Element): void {
      this.cb([{ isIntersecting: true, target: el } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
    }
    disconnect(): void {}
    unobserve(): void {}
    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  }
  beforeEach(() => {
    globalThis.IntersectionObserver = Visible as unknown as typeof IntersectionObserver;
  });

  /** A real model: every lesson before `hereLesson` is built, `hereLesson` is in progress, the rest are not started. */
  const modelAt = (hereLesson: string | null): PathModel => {
    const all = fixtureContent().lessonsInPathOrder().map((l) => l.id);
    const at = hereLesson === null ? all.length : all.indexOf(hereLesson);
    const events = [
      ...all.slice(0, at).map((lesson) => ev('lesson.done', { lesson })),
      ...(hereLesson ? [ev('lesson.step', { lesson: hereLesson, stepId: 's1', stepKind: 'read' as const })] : []),
    ];
    return buildPathModel(fixtureContent(), { lessons: lessonsFixture(events), mastery: noMastery });
  };
  const withHere = (hereUnit: string | null): PathModel =>
    modelAt(hereUnit === null ? null : hereUnit === 'hash-maps' ? 'hm-3' : hereUnit === 'trees' ? 'tr-3' : 'arr-1');
  const swekIn = (): string[] =>
    [...container.querySelectorAll<SVGGElement>('g[data-actor="swek"]')].map((g) => g.closest('section')!.dataset.unit!);

  it('puts exactly one Swek in the here unit', () => {
    mount(model());
    expect(container.querySelectorAll('g[data-actor="swek"]')).toHaveLength(1);
    expect(swekIn()).toEqual(['arrays']);
  });

  it('puts Swek in the last unit when every lesson is built', () => {
    mount(withHere(null));
    expect(swekIn()).toEqual(['sliding-window']);
  });

  it('shows no Swek and no error for an empty model', () => {
    mount({ courses: [], units: [], here: null });
    expect(container.querySelectorAll('g[data-actor="swek"]')).toHaveLength(0);
    expect(errors).not.toHaveBeenCalled();
  });

  it('builds a real model: the here lesson is the first unbuilt one and the spot has hop targets', () => {
    for (const unit of ['hash-maps', 'trees']) {
      const m = withHere(unit);
      const u = m.units.find((x) => x.id === unit)!;
      expect(m.here).toEqual({ unitId: unit, lessonId: u.lessons[2]!.id });
      expect(u.built).toBe(2);
      expect(u.lessons.slice(0, 2).every((l) => l.state.kind === 'built')).toBe(true);
      const spot = swekSpot(m, m.units.map((x) => islandScene(x, 'light')));
      expect(spot!.unitId).toBe(unit);
      expect(spot!.targets.length).toBeGreaterThan(0);
    }
  });

  describe('timed', () => {
    const PERIOD = 3400;
    const HOP = 520;
    const transform = (unit: string): string | null =>
      container.querySelector(`section[data-unit="${unit}"] g[data-actor="swek"]`)?.getAttribute('transform') ?? null;
    const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
    const mountAsync = async (el: React.ReactElement) => {
      root = createRoot(container);
      await act(async () => root!.render(el));
      await advance(0);
    };
    const rerender = async (el: React.ReactElement) => {
      await act(async () => root!.render(el));
      await advance(0);
    };

    beforeEach(() => {
      resetFixtures();
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
      vi.spyOn(Math, 'random').mockReturnValue(0);
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
    });
    afterEach(() => {
      act(() => root?.unmount());
      root = null;
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
      vi.useRealTimers();
    });

    it('keeps exactly one Swek when the here unit moves from hash-maps to trees, and he hops on both', async () => {
      await mountAsync(<PathHome model={withHere('hash-maps')} />);
      expect(swekIn()).toEqual(['hash-maps']);
      const home1 = transform('hash-maps');
      await advance(3400 + 520 + 100);
      expect(transform('hash-maps')).not.toBe(home1);

      await rerender(<PathHome model={withHere('trees')} />);
      expect(swekIn()).toEqual(['trees']);
      const home2 = transform('trees');
      expect(home2).not.toBeNull();
      await advance(PERIOD + HOP + 100);
      expect(transform('trees')).not.toBe(home2);
      expect(swekIn()).toEqual(['trees']);
      expect(errors).not.toHaveBeenCalled();
    });

    it('a theme switch re-places Swek at the new home without a hop', async () => {
      await mountAsync(<PathHome model={model()} />);
      const sectionBefore = container.querySelector('section[data-unit="arrays"]');
      expect(swekIn()).toEqual(['arrays']);
      const lightHome = transform('arrays');
      const frames = vi.spyOn(globalThis, 'requestAnimationFrame');

      await act(async () => {
        document.documentElement.dataset.theme = 'dark';
        await Promise.resolve();
      });
      await advance(0);

      expect(container.querySelectorAll('g[data-actor="swek"]')).toHaveLength(1);
      expect(swekIn()).toEqual(['arrays']);
      expect(container.querySelector('section[data-unit="arrays"]')).toBe(sectionBefore);
      const m = model();
      const dark = swekSpot(m, m.units.map((u) => islandScene(u, 'dark')))!;
      const light = swekSpot(m, m.units.map((u) => islandScene(u, 'light')))!;
      expect(dark.home).not.toEqual(light.home);
      // At the new home at once: the transform changed and no animation frame was requested.
      expect(transform('arrays')).not.toBe(lightHome);
      expect(frames).not.toHaveBeenCalled();
    });
  });

  it('never gives Swek focus or adds tab stops: the focus order matches the same islands without him', async () => {
    const FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]';
    const order = (el: ParentNode) =>
      [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].map((n) => [n.tagName, n.dataset.lesson ?? '', n.getAttribute('tabindex')]);
    const m = model();
    mount(m);
    await act(async () => {});
    expect(container.querySelectorAll('g[data-actor="swek"]')).toHaveLength(1);
    expect(container.querySelectorAll('g[data-actor="swek"][tabindex], g[data-actor="swek"] [tabindex]')).toHaveLength(0);
    const withSwek = order(container);
    expect(withSwek).toHaveLength(20);
    expect(document.activeElement).toBe(document.body);
    act(() => root!.unmount());

    const bare = document.createElement('div');
    document.body.append(bare);
    root = createRoot(bare);
    act(() =>
      root!.render(
        <>
          {m.units.map((u) => (
            <Island key={u.id} unit={u} island={islandScene(u, 'light')} theme="light" />
          ))}
        </>,
      ),
    );
    expect(bare.querySelectorAll('g[data-actor]')).toHaveLength(0);
    expect(order(bare)).toEqual(withSwek);
  });
});
