// The voxel version of the "Collisions and load factor" bucketScene figure (content-format Task 9).
import { createElement, act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import figures from '../../content/courses/data-structures/hash-maps/collisions-and-load-factor/figures.tsx';
import {
  bucketItems, bucketLabels, bucketScene,
} from '../../content/courses/data-structures/hash-maps/collisions-and-load-factor/bucket-voxels.tsx';
import { render } from '@/engine';
import { THEMES } from '@/engine';
import { loadIsolatedLessons } from './build/isolated-lessons.ts';
import type { LessonFigures } from './figures.ts';
import type { FigureRef } from './schema/index.ts';
import type { BuiltLesson } from './types.ts';
import { resolve } from 'node:path';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DIR = resolve(import.meta.dirname, '../../content/courses/data-structures/hash-maps/collisions-and-load-factor');
const lib = figures as LessonFigures;

type Props = { size: number; items: [string, number][]; hot?: number | number[] };
let figure: FigureRef;
let frames: Props[];

beforeAll(() => {
  const loaded = loadIsolatedLessons([DIR]);
  if (!loaded.bundle) throw new Error('lesson did not load');
  const lesson = loaded.bundle.lessons.find((l) => l.id === 'collisions-and-load-factor') as BuiltLesson;
  const step = lesson.steps.find((s) => (s as { figure?: FigureRef }).figure?.name === 'bucketScene') as unknown as {
    figure: FigureRef;
    frames: { props: Record<string, unknown> }[];
  };
  figure = step.figure;
  frames = step.frames.map((f) => lib.bucketScene!.props.parse({ ...figure.props, ...f.props }) as Props);
});

const texts = (markup: string) => [...markup.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1] as string);
const count = (arr: string[], v: string) => arr.filter((x) => x === v).length;

describe('bucketItems', () => {
  it('draws a base row of size buckets, with the hot one as a lot', () => {
    for (const p of frames) {
      const row = bucketItems(p).filter((i) => i.z === 0);
      expect(row.map((i) => i.x)).toEqual(Array.from({ length: p.size }, (_, i) => i));
      const hot = p.hot === undefined ? [] : Array.isArray(p.hot) ? p.hot : [p.hot];
      expect(row.filter((i) => i.t === 'lot').map((i) => i.x)).toEqual(hot);
      expect(row.filter((i) => i.t === 'base')).toHaveLength(p.size - hot.length);
    }
  });

  it('stacks one block per key, z = height in its bucket, current when hot else learned', () => {
    const last = frames[4]!;
    const blocks = bucketItems(last).filter((i) => i.z > 0);
    expect(blocks.map((b) => [b.x, b.y, b.z, b.t])).toEqual([
      [2, 0, 1, 'current'], [2, 0, 2, 'current'], [3, 0, 1, 'learned'], [2, 0, 3, 'current'],
    ]);
    const plain = bucketItems(frames[1]!).filter((i) => i.z > 0);
    expect(plain.map((b) => [b.x, b.z, b.t])).toEqual([[2, 1, 'learned']]);
  });

  it('builds 10 buckets for the size 10 frame and fits the 360 frame', () => {
    const p = frames[5]!;
    expect(p.size).toBe(10);
    expect(bucketItems(p).filter((i) => i.z === 0)).toHaveLength(10);
    const vb = render(bucketScene(p), THEMES.light, { over: bucketLabels(p, 'light') }).viewBox;
    expect(vb.w).toBeLessThanOrEqual(360);
  });
});

describe('bucketLabels', () => {
  it('prints each key and each bucket number once, at least 12.5 units', () => {
    for (const theme of ['light', 'dark'] as const) {
      for (const p of frames) {
        const markup = bucketLabels(p, theme)(34, () => {});
        const t = texts(markup);
        for (const [k] of p.items) expect(count(t, k), `${k}`).toBe(p.items.filter(([x]) => x === k).length);
        for (let b = 0; b < p.size; b++) expect(count(t, String(b)), `bucket ${b}`).toBe(1);
        expect(t).not.toContain(String(p.size));
        for (const m of markup.matchAll(/font-size="([\d.]+)"/g)) expect(Number(m[1])).toBeGreaterThanOrEqual(12.5);
      }
    }
  });
});

describe('the rendered figure', () => {
  let host: HTMLElement;
  afterEach(() => host?.remove());

  it('is a figure with one figcaption and an svg labelled by the alt, holding the voxel scene', () => {
    host = document.createElement('div');
    document.body.append(host);
    const p = frames[4]!;
    act(() => {
      createRoot(host).render(
        createElement(lib.bucketScene!.Component, { ...p, alt: figure.alt!, caption: figure.caption, number: 6 }),
      );
    });
    const fig = host.querySelector('figure')!;
    expect(fig).not.toBeNull();
    expect(fig.querySelectorAll('figcaption')).toHaveLength(1);
    expect(fig.querySelector('figcaption')!.textContent).toMatch(/^Fig\. 6 · /);
    expect(fig.querySelector('svg[role="img"]')!.getAttribute('aria-label')).toBe('Hash table buckets with stacked items');
    expect(fig.querySelector('svg[data-rendered="true"]')).not.toBeNull();
    const t = [...fig.querySelectorAll('text')].map((x) => x.textContent);
    for (const k of ['cat', 'dog', 'owl', 'elk']) expect(t).toContain(k);
    for (let b = 0; b < 5; b++) expect(t).toContain(String(b));
    expect(t.join(' ')).not.toMatch(/load factor/);
  });
});
