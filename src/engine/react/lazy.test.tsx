import { act, createRef } from 'react';
import type { ReactElement, RefObject } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIXTURES } from '../testing/fixtures.ts';
import { LIGHT } from '../themes/index.ts';
import type { Scene } from '../core/types.ts';
import { VoxelScene } from './index.ts';
import type { RiseInOptions, VoxelSceneHandle } from './index.ts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const scene: Scene = FIXTURES.find((f) => f.name === 'finish')!.build({ port: LIGHT, ref: LIGHT }).scene;
const RISE: RiseInOptions = { durationMs: 300, staggerMs: 60, easing: 'ease-out', fadeMs: 120, reducedMotion: false };

interface Observed { callback: IntersectionObserverCallback; element: Element; options: IntersectionObserverInit | undefined; disconnect: () => void }
let observers: Observed[];
const original = globalThis.IntersectionObserver;

function stubObserver(): void {
  class Stub {
    constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
      this.entry = { callback, element: null as unknown as Element, options, disconnect: vi.fn<() => void>() };
      observers.push(this.entry);
    }
    entry: Observed;
    observe(el: Element): void { this.entry.element = el; }
    disconnect(): void { this.entry.disconnect(); }
    unobserve(): void {}
    takeRecords(): IntersectionObserverEntry[] { return []; }
  }
  globalThis.IntersectionObserver = Stub as unknown as typeof IntersectionObserver;
}
const intersect = (isIntersecting: boolean): void => {
  const o = observers[observers.length - 1]!;
  act(() => o.callback([{ isIntersecting, target: o.element } as IntersectionObserverEntry], {} as IntersectionObserver));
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
  root = createRoot(container);
  act(() => root!.render(el));
};
const svgOf = (): SVGSVGElement => container.querySelector('svg')!;
const dataKs = (): number => svgOf().querySelectorAll(':scope > g[data-k]').length;

describe('lazy VoxelScene', () => {
  it('keeps the viewBox and no markup until it is near', () => {
    mount(<VoxelScene scene={scene} theme="light" lazy />);
    expect(svgOf().dataset.rendered).toBe('false');
    expect(svgOf().getAttribute('viewBox')).toMatch(/\d/);
    expect(dataKs()).toBe(0);
  });

  it('draws and removes markup and actors as it enters and leaves, and keeps a moved actor', () => {
    const handle = createRef<VoxelSceneHandle>();
    mount(<VoxelScene scene={scene} theme="light" lazy actors={[{ id: 'swek', at: [2, 1, 2] }]} ref={handle} />);
    const viewBox = svgOf().getAttribute('viewBox');
    intersect(true);
    expect(svgOf().dataset.rendered).toBe('true');
    expect(dataKs()).toBe(scene.items.length);
    expect(container.querySelector('g[data-actor="swek"]')).not.toBeNull();
    intersect(false);
    expect(svgOf().dataset.rendered).toBe('false');
    expect(dataKs()).toBe(0);
    expect(container.querySelector('g[data-actor="swek"]')).toBeNull();
    expect(svgOf().getAttribute('viewBox')).toBe(viewBox);
    handle.current!.placeActor('swek', [0, 1, 3]);
    intersect(true);
    const g = container.querySelector('g[data-actor="swek"]')!;
    expect(g).not.toBeNull();
    expect(handle.current!.getActor('swek')).toEqual([0, 1, 3]);
    expect(g.getAttribute('transform')).toMatch(/translate/);
  });

  it('observes with the default margin or the given root, only after mount', () => {
    const rootEl = document.createElement('div');
    document.body.append(rootEl);
    const rootRef: RefObject<Element | null> = { current: rootEl };
    mount(<VoxelScene scene={scene} theme="light" lazy={{ root: rootRef }} />);
    expect(observers).toHaveLength(1);
    expect(observers[0]!.element).toBe(svgOf());
    expect(observers[0]!.options).toMatchObject({ rootMargin: '100% 0px', root: rootEl });
  });

  it('creates no observer without lazy', () => {
    mount(<VoxelScene scene={scene} theme="light" />);
    expect(observers).toHaveLength(0);
    expect(dataKs()).toBe(scene.items.length);
  });

  it('renders at once when there is no IntersectionObserver', () => {
    // @ts-expect-error -- simulating a browser without IntersectionObserver
    delete globalThis.IntersectionObserver;
    mount(<VoxelScene scene={scene} theme="light" lazy />);
    expect(dataKs()).toBe(scene.items.length);
  });

  it('resolves riseIn and moveActor at once while hidden', async () => {
    const animate = vi.fn();
    const originalAnimate = Element.prototype.animate;
    Element.prototype.animate = animate as unknown as typeof Element.prototype.animate;
    try {
      const handle = createRef<VoxelSceneHandle>();
      mount(<VoxelScene scene={scene} theme="light" lazy actors={[{ id: 'swek', at: [2, 1, 2] }]} ref={handle} />);
      await expect(handle.current!.riseIn(['x'], RISE)).resolves.toBeUndefined();
      await expect(handle.current!.moveActor('swek', [0, 1, 3], { durationMs: 480 })).resolves.toBe('done');
      expect(handle.current!.getActor('swek')).toEqual([0, 1, 3]);
      expect(animate).not.toHaveBeenCalled();
    } finally {
      Element.prototype.animate = originalAnimate;
    }
  });
});
