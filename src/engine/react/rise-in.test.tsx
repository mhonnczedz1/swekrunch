import { act, createRef, useLayoutEffect } from 'react';
import type { ReactElement } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIXTURES } from '../testing/fixtures.ts';
import { LIGHT } from '../themes/index.ts';
import type { Scene } from '../core/types.ts';
import { animateRiseIn } from './rise-in.ts';
import { VoxelScene } from './index.ts';
import type { RiseInOptions, VoxelSceneHandle } from './index.ts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NS = 'http://www.w3.org/2000/svg';
const OPTS: RiseInOptions = { durationMs: 300, staggerMs: 60, easing: 'ease-out', fadeMs: 120, reducedMotion: false };

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- the parameters type the mock calls
const animate = vi.fn(function (this: Element, ..._args: [Keyframe[], KeyframeAnimationOptions]) {
  return { finished: Promise.resolve(), cancel: vi.fn() };
});
const original = Element.prototype.animate;
beforeEach(() => {
  animate.mockClear();
  Element.prototype.animate = animate as unknown as typeof Element.prototype.animate;
});
afterEach(() => {
  Element.prototype.animate = original;
});

function svgWith(entries: ReadonlyArray<readonly [id: string, k: number]>): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg') as SVGSVGElement;
  svg.innerHTML = entries.map(([id, k]) => `<g data-k="${k.toFixed(4)}" data-id="${id}"></g>`).join('') + '<g data-k="9.0000"></g>';
  return svg;
}
const idsCalled = (): (string | null)[] => animate.mock.contexts.map((el) => (el as Element).getAttribute('data-id'));

describe('animateRiseIn', () => {
  const svg = (): SVGSVGElement => svgWith([['c', 3], ['a', 1], ['b', 2]]);

  it('animates in data-k order with a stagger and a one-block distance', async () => {
    await animateRiseIn(svg(), ['c', 'a', 'b'], 30, OPTS);
    expect(idsCalled()).toEqual(['a', 'b', 'c']);
    expect(animate.mock.calls.map((c) => c[1].delay)).toEqual([0, 60, 120]);
    expect(animate.mock.calls[0]![0]).toEqual([
      { transform: 'translateY(30px)', opacity: 0 },
      { transform: 'translateY(0px)', opacity: 1 },
    ]);
    expect(animate.mock.calls[0]![1]).toMatchObject({ duration: 300, easing: 'ease-out', fill: 'backwards' });
  });

  it('takes a distance option and animates only transform and opacity', async () => {
    await animateRiseIn(svg(), ['a'], 30, { ...OPTS, distance: 12 });
    const frames = animate.mock.calls[0]![0] as Keyframe[];
    expect(frames[0]!.transform).toBe('translateY(12px)');
    for (const f of frames) expect(Object.keys(f).every((k) => k === 'transform' || k === 'opacity')).toBe(true);
  });

  it('fades for reduced motion', async () => {
    await animateRiseIn(svg(), ['a', 'b'], 30, { ...OPTS, reducedMotion: true });
    expect(animate.mock.calls[0]![0]).toEqual([{ opacity: 0 }, { opacity: 1 }]);
    expect(animate.mock.calls.map((c) => c[1])).toEqual([
      expect.objectContaining({ duration: 120, delay: 0 }),
      expect.objectContaining({ duration: 120, delay: 0 }),
    ]);
  });

  it('skips unknown ids and resolves an empty list at once', async () => {
    await animateRiseIn(svg(), ['zzz'], 30, OPTS);
    await animateRiseIn(svg(), [], 30, OPTS);
    expect(animate).not.toHaveBeenCalled();
  });
});

describe('riseIn before paint', () => {
  const base = FIXTURES.find((f) => f.name === 'finish')!.build({ port: LIGHT, ref: LIGHT }).scene;
  const scene: Scene = {
    ...base,
    items: base.items.filter((it) => it.t !== 'robot').map((it, i) => (i < 3 ? { ...it, id: `i${i}` } : it)),
  };
  const IDS = ['i0', 'i1', 'i2'];
  let container: HTMLElement;
  let root: Root | null;
  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    document.body.append(container);
    root = null;
  });
  afterEach(() => {
    if (root) act(() => root!.unmount());
  });

  function Page({ out }: { out: { p?: Promise<void>; animatedAtCall?: number } }): ReactElement {
    const handle = createRef<VoxelSceneHandle>();
    useLayoutEffect(() => {
      out.p = handle.current!.riseIn(IDS, OPTS);
      out.animatedAtCall = animate.mock.calls.length;
    }, [handle, out]);
    return <VoxelScene scene={scene} theme="light" ref={handle} />;
  }

  function watch(): { late: string[]; stop(): void } {
    const late: string[] = [];
    const seen = new Set<string>();
    const observer = new MutationObserver((records) => {
      for (const r of records) {
        for (const n of Array.from(r.addedNodes)) {
          if (!(n instanceof Element)) continue;
          for (const el of [n, ...Array.from(n.querySelectorAll('g[data-id]'))]) {
            const id = el.getAttribute('data-id');
            if (!id || !IDS.includes(id)) continue;
            seen.add(id);
            if (!animate.mock.contexts.includes(el)) late.push(id);
          }
        }
      }
    });
    observer.observe(container, { subtree: true, childList: true });
    return {
      late,
      stop() {
        observer.disconnect();
        expect([...seen].sort()).toEqual(IDS);
      },
    };
  }

  it('animates the items before paint on a hydrated load', async () => {
    container.innerHTML = renderToString(<Page out={{}} />);
    const out: { p?: Promise<void>; animatedAtCall?: number } = {};
    const w = watch();
    let settled = false;
    await act(async () => {
      root = hydrateRoot(container, <Page out={out} />);
    });
    await Promise.resolve();
    w.stop();
    expect(w.late).toEqual([]);
    // The svg was still empty when the parent asked, so nothing ran then; the three ran after the markup committed.
    expect(out.animatedAtCall).toBe(0);
    expect(animate).toHaveBeenCalledTimes(3);
    void out.p!.then(() => (settled = true));
    await out.p;
    expect(settled).toBe(true);
  });

  it('animates the items before paint on a client mount', async () => {
    const out: { p?: Promise<void>; animatedAtCall?: number } = {};
    const w = watch();
    root = createRoot(container);
    await act(async () => root!.render(<Page out={out} />));
    await Promise.resolve();
    w.stop();
    expect(w.late).toEqual([]);
    expect(animate).toHaveBeenCalledTimes(3);
    await out.p;
  });
});
