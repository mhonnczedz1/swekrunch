import { act } from 'react';
import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cachedRender, project, THEMES } from '@/engine';
import { Island, lampLayers } from './island';
import { hitBox } from './hit-box';
import { islandScene } from './island-scene';
import { buildingLabel, unitCaption } from './labels';
import { makeUnit } from './testing/fixtures';
import type { PathUnit } from './model';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const unit = (opts: Partial<Pick<PathUnit, 'here' | 'landmark'>> = {}): PathUnit =>
  makeUnit(
    [
      ['a', { kind: 'built', level: 2, due: false }],
      ['b', { kind: 'in-progress' }],
      ['c', { kind: 'not-started' }],
    ],
    opts,
  );

let observers: { callback: IntersectionObserverCallback; element: Element }[];
const original = globalThis.IntersectionObserver;
function stubObserver(): void {
  class Stub {
    entry: { callback: IntersectionObserverCallback; element: Element };
    constructor(callback: IntersectionObserverCallback) {
      this.entry = { callback, element: null as unknown as Element };
      observers.push(this.entry);
    }
    observe(el: Element): void {
      this.entry.element = el;
    }
    disconnect(): void {}
    unobserve(): void {}
    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  }
  globalThis.IntersectionObserver = Stub as unknown as typeof IntersectionObserver;
}
const intersect = (): void => {
  for (const o of observers) act(() => o.callback([{ isIntersecting: true, target: o.element } as IntersectionObserverEntry], {} as IntersectionObserver));
};

let container: HTMLElement;
let root: Root | null;
beforeEach(() => {
  document.body.innerHTML = '';
  observers = [];
  stubObserver();
  container = document.createElement('div');
  document.body.append(container);
  root = null;
});
afterEach(() => {
  if (root) act(() => root!.unmount());
  globalThis.IntersectionObserver = original;
  vi.restoreAllMocks();
});

const mount = (el: ReactElement): void => {
  root ??= createRoot(container);
  act(() => root!.render(el));
};
const view = (u: PathUnit, theme: 'light' | 'dark', extra: Partial<Parameters<typeof Island>[0]> = {}): ReactElement => (
  <Island unit={u} island={islandScene(u, theme)} theme={theme} {...extra} />
);
const buttons = (): HTMLButtonElement[] => Array.from(container.querySelectorAll<HTMLButtonElement>('button[data-lesson]'));
const svgOf = (): SVGSVGElement => container.querySelector('svg')!;

describe('Island', () => {
  it('renders one labeled button per lesson, in order, with its state', () => {
    const u = unit();
    mount(view(u, 'light'));
    const bs = buttons();
    expect(bs.map((b) => b.getAttribute('aria-label'))).toEqual(u.lessons.map(buildingLabel));
    expect(bs.map((b) => b.dataset.state)).toEqual(['built', 'in-progress', 'not-started']);
    expect(bs.every((b) => b.type === 'button')).toBe(true);
  });

  it('marks a due building as due', () => {
    const u = makeUnit([['a', { kind: 'built', level: 1, due: true }]]);
    mount(view(u, 'light'));
    expect(buttons()[0]!.dataset.state).toBe('due');
  });

  it('positions each button at its hit box, inside the wrapper', () => {
    const u = unit();
    const island = islandScene(u, 'light');
    mount(view(u, 'light'));
    const { viewBox } = cachedRender(
      { ...island.scene, items: island.scene.items },
      THEMES.light,
    );
    const bs = buttons();
    island.buildings.forEach((b, i) => {
      const { leftPct, topPct } = hitBox(b.top, viewBox, island.scene.u);
      expect(parseFloat(bs[i]!.style.left)).toBeCloseTo(leftPct, 2);
      expect(parseFloat(bs[i]!.style.top)).toBeCloseTo(topPct, 2);
      expect(bs[i]!.parentElement).toBe(container.querySelector('[data-wrap]'));
    });
  });

  it('sets aspect-ratio from the viewBox before the observer fires, and fills the svg after', () => {
    mount(view(unit(), 'light'));
    const wrap = container.querySelector<HTMLElement>('[data-wrap]')!;
    const [, , w, h] = svgOf().getAttribute('viewBox')!.split(/\s+/).map(Number);
    const [aw, ah] = wrap.style.aspectRatio.split('/').map((s) => parseFloat(s));
    expect(aw! / ah!).toBeCloseTo(w! / h!, 3);
    expect(svgOf().querySelectorAll('g[data-k]').length).toBe(0);
    intersect();
    expect(svgOf().querySelectorAll('g[data-k]').length).toBeGreaterThan(0);
  });

  it('calls onSelectLesson with the lesson ID and the button', () => {
    const onSelect = vi.fn<(id: string, el: HTMLButtonElement) => void>();
    mount(view(unit(), 'light', { onSelectLesson: onSelect }));
    const b = buttons()[1]!;
    act(() => b.click());
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('b', b);
  });

  it('does nothing on click without onSelectLesson', () => {
    mount(view(unit(), 'light'));
    expect(() => act(() => buttons()[0]!.click())).not.toThrow();
  });

  it('shows the here state and caption', () => {
    const u = unit({ here: true });
    mount(view(u, 'light'));
    const section = container.querySelector('section')!;
    expect(section.dataset.here).toBe('true');
    expect(section.dataset.unit).toBe(u.id);
    expect(section.getAttribute('aria-label')).toBe(`Unit ${u.title}`);
    expect(section.textContent).toContain('You are here');
    expect(section.textContent).toContain(u.title);
  });

  it('shows the built count caption when not here', () => {
    const u = unit();
    mount(view(u, 'light'));
    expect(container.querySelector('section')!.dataset.here).toBeUndefined();
    expect(container.querySelector('small')!.textContent).toBe(unitCaption(u));
  });

  it('keeps the svg hidden from assistive tech', () => {
    mount(view(unit(), 'light'));
    expect(svgOf().getAttribute('aria-hidden')).toBe('true');
    expect(svgOf().hasAttribute('aria-label')).toBe(false);
  });

  it('re-renders with the dark items when the theme changes', () => {
    const u = unit();
    mount(view(u, 'light'));
    intersect();
    const light = svgOf().querySelectorAll('g[data-k]').length;
    mount(view(u, 'dark'));
    intersect();
    expect(svgOf().querySelectorAll('g[data-k]').length).toBeGreaterThan(light);
  });

  it('draws the brighter planned-landmark lamp in dark only', () => {
    const u = unit({ landmark: 'planned' });
    mount(view(u, 'dark'));
    intersect();
    expect(svgOf().innerHTML).toContain('lampGlow');
    mount(view(u, 'light'));
    intersect();
    expect(svgOf().innerHTML).not.toContain('lampGlow');
  });

  it('puts the lamp on the landmark flag and grows the viewBox to hold its glow', () => {
    const u = unit({ landmark: 'planned' });
    const island = islandScene(u, 'dark');
    mount(view(u, 'dark'));
    intersect();
    const glow = svgOf().querySelector('circle[fill="url(#lampGlow)"]')!;
    const cx = Number(glow.getAttribute('cx'));
    const cy = Number(glow.getAttribute('cy'));
    const r = Number(glow.getAttribute('r'));
    const flag = island.scene.items.find((it) => it.id === `lm:${island.landmark!.courseId}:flag`)!;
    const [fx, fy] = project(flag.x + 0.5, flag.y + 0.5, flag.z + 1.1, island.scene.u);
    expect(cx).toBeCloseTo(fx, 1);
    expect(cy).toBeCloseTo(fy, 1);
    const [, vy, , vh] = svgOf().getAttribute('viewBox')!.split(/\s+/).map(Number);
    expect(vy!).toBeLessThanOrEqual(cy - r);
    expect(vy! + vh!).toBeGreaterThan(cy + r);
  });

  it('tracks the lamp glow top so the viewBox always grows to hold it', () => {
    const island = islandScene(unit({ landmark: 'planned' }), 'dark');
    const over = lampLayers(island, 'dark')!.over!;
    const track = vi.fn();
    const markup = over(island.scene.u, track);
    const cy = Number(/cy="([^"]+)" r="[^"]+" fill="url\(#lampGlow\)"/.exec(markup)![1]);
    const pts = track.mock.calls.flatMap((c) => c[0] as [number, number][]);
    expect(pts.length).toBeGreaterThan(0);
    expect(Math.min(...pts.map((p) => p[1]))).toBeLessThanOrEqual(cy - island.scene.u * 0.8);
  });
});

describe('Island actors and sectionRef', () => {
  const swekCount = (): number => svgOf().querySelectorAll('g[data-actor="swek"]').length;

  it('holds one Swek actor with actors, and none without', () => {
    mount(view(unit({ here: true }), 'light', { actors: [{ id: 'swek', at: [1, 1, 2] }] }));
    intersect();
    expect(swekCount()).toBe(1);
    mount(view(unit({ here: true }), 'light', { actors: [] }));
    intersect();
    expect(swekCount()).toBe(0);
  });

  it('has no actor by default', () => {
    mount(view(unit(), 'light'));
    intersect();
    expect(swekCount()).toBe(0);
  });

  it('gives sectionRef the section', () => {
    const sectionRef = { current: null as HTMLElement | null };
    mount(view(unit(), 'light', { sectionRef }));
    expect(sectionRef.current).toBe(container.querySelector('section'));
  });
});
