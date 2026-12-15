// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { sky, skyline } from '../backdrop/sky.ts';
import { loadReference } from '../testing/reference.ts';
import { normalizeSvg } from '../testing/normalize.ts';
import { cullHidden } from './cull.ts';
import { toElementPoint } from './geometry.ts';
import { project } from './project.ts';
import { render } from './render.ts';
import { rng } from './rng.ts';
import { DEFS_SVG } from './svg.ts';
import { STYLE_KEYS } from './types.ts';
import type { Item, ItemType, Point, ViewBox } from './types.ts';
import { LIGHT } from '../themes/index.ts';

const ref = loadReference();
const SEEDS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

// The 05 mockup's own `cull` and `toScreen`, run as written, so the helpers are checked against the source of truth.
const mockup = readFileSync(resolve(process.cwd(), 'docs/design/explorations/05-layouts.html'), 'utf8');
function fromMockup<T>(pattern: RegExp, name: string): T {
  const code = pattern.exec(mockup)?.[0];
  if (!code) throw new Error(`05-layouts.html no longer defines ${name}`);
  return vm.runInNewContext(`${code}\n${name}`) as T;
}
const cull05 = fromMockup<(v: Item[]) => Item[]>(/function cull\(v\) \{[\s\S]*?\n\}/, 'cull');
const toScreen05 = fromMockup<(svg: object, p: Point) => Point>(/const toScreen = [^\n]*/, 'toScreen');

const ids = (svg: string, attr: 'id' | 'url'): string[] =>
  attr === 'id' ? [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]!) : [...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]!);

describe('sky', () => {
  it.each(SEEDS.flatMap((seed) => [true, false].map((moon) => [seed, moon] as const)))(
    'seed %i with moon %s matches the reference',
    (seed, moon) => {
      const expected = ref.sky(seed, moon);
      expect(normalizeSvg(sky(seed, moon))).toBe(normalizeSvg(expected));
    },
  );

  it.each([-3, 0.5, 37, 1000, 123456789])('seed %s (outside 0 to 9) matches the reference', (seed) => {
    for (const moon of [true, false]) expect(normalizeSvg(sky(seed, moon))).toBe(normalizeSvg(ref.sky(seed, moon)));
  });

  it('is a real sky: the sky svg, the horizon, 46 stars, and a moon only when asked for', () => {
    const night = sky(4, false);
    const lit = sky(4, true);
    expect(night.startsWith('<svg class="sky" viewBox="0 0 600 400"')).toBe(true);
    expect(night.trimEnd().endsWith('</svg>')).toBe(true);
    expect(night).toContain('fill="url(#horizon)"');
    // the horizon ellipse is not a star; the moon adds 5 circles (halo, disc, 3 craters)
    expect((night.match(/<circle /g) ?? []).length).toBe(46);
    expect((lit.match(/<circle /g) ?? []).length).toBe(51);
    expect(night).not.toContain('moonLight');
    expect(lit).toContain('fill="url(#moonLight)"');
    // the moon is added after the stars: the stars do not change
    expect(lit.startsWith(night.replace(/<\/svg>\s*$/, ''))).toBe(true);
  });

  it('is deterministic per seed and differs between seeds', () => {
    expect(sky(5, true)).toBe(sky(5, true));
    expect(sky(5, true)).not.toBe(sky(6, true));
    expect(skyline(5)).toBe(skyline(5));
    expect(skyline(5)).not.toBe(skyline(6));
  });

  it('only refers to gradients and filters that the shared defs define', () => {
    const defined = new Set(ids(DEFS_SVG, 'id'));
    for (const svg of [sky(2, true), skyline(2)]) {
      const used = ids(svg, 'url');
      expect(used.length).toBeGreaterThan(0);
      for (const id of used) expect(defined.has(id), `#${id} is in DEFS_SVG`).toBe(true);
    }
  });
});

describe('skyline', () => {
  it.each(SEEDS)('seed %i matches the reference', (seed) => {
    expect(normalizeSvg(skyline(seed))).toBe(normalizeSvg(ref.skyline(seed)));
  });

  it.each([-3, 0.5, 37, 1000, 123456789])('seed %s (outside 0 to 9) matches the reference', (seed) => {
    expect(normalizeSvg(skyline(seed))).toBe(normalizeSvg(ref.skyline(seed)));
  });

  it('is a real skyline: the skyline svg, a crane, and many buildings', () => {
    const s = skyline(3);
    expect(s.startsWith('<svg class="skyline" viewBox="0 0 600 200"')).toBe(true);
    expect(s.trimEnd().endsWith('</svg>')).toBe(true);
    expect(s).toContain('<line x1="470" y1="200" x2="470" y2="58"/>');
    expect((s.match(/<rect /g) ?? []).length).toBeGreaterThan(20);
    expect((s.match(/<polygon /g) ?? []).length).toBeGreaterThan(5);
  });
});

/** A 3 by 3 plate at z 0 over cliffs at z -2 and -1: 27 items. */
function island(): Item[] {
  const v: Item[] = [];
  for (const z of [-2, -1]) for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) v.push({ x, y, z, t: 'cliff' });
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) v.push({ x, y, z: 0, t: 'base' });
  return v;
}
const at = (v: readonly Item[], x: number, y: number, z: number): boolean => v.some((it) => it.x === x && it.y === y && it.z === z);
const swapPlate = (v: Item[], replacement: Item): Item[] =>
  v.map((it) => (it.x === 0 && it.y === 0 && it.z === 0 ? replacement : it));

describe('cullHidden', () => {
  it('drops the covered cliffs of a 3 by 3 plate over two cliff layers', () => {
    const v = island();
    expect(v).toHaveLength(27);
    const out = cullHidden(v);
    expect(out).toHaveLength(19);
    expect(at(out, 0, 0, -2)).toBe(false);
    expect(at(out, 0, 0, -1)).toBe(false);
    // dropped: the cliffs with +x, +y, and +z all solid, which are x and y in {0, 1} at both layers
    for (const z of [-2, -1]) for (const x of [0, 1]) for (const y of [0, 1]) expect(at(out, x, y, z), `${x},${y},${z}`).toBe(false);
    expect(at(out, 2, 0, -1)).toBe(true); // open at +x
    expect(at(out, 0, 2, -1)).toBe(true); // open at +y
    expect(at(out, 0, 0, 0)).toBe(true);
    expect(out.filter((it) => it.t === 'cliff')).toHaveLength(10);
    expect(out.filter((it) => it.t === 'base')).toHaveLength(9);
  });

  it('keeps the input order and the item data of what it keeps, and leaves the input alone', () => {
    const v = island();
    const before = JSON.parse(JSON.stringify(v)) as Item[];
    const covered = (it: Item): boolean => it.t === 'cliff' && it.x < 2 && it.y < 2;
    const out = cullHidden(v);
    expect(v).toEqual(before);
    expect(out).not.toBe(v);
    expect(out).toEqual(v.filter((it) => !covered(it)));
    expect(cullHidden(Object.freeze(v.map((it) => Object.freeze({ ...it }))))).toEqual(out);
  });

  it('returns an empty array for an empty scene', () => {
    expect(cullHidden([])).toEqual([]);
  });

  it('is idempotent', () => {
    const once = cullHidden(island());
    expect(cullHidden(once)).toEqual(once);
  });

  it('keeps (0,0,-1) when the plate block above it is a robot, a lamp, or a flag at (0.15, 0.15, 0)', () => {
    const replacements: Item[] = [
      { x: 0, y: 0, z: 0, t: 'robot' },
      { x: 0, y: 0, z: 0, t: 'lamp' },
      { x: 0.15, y: 0.15, z: 0, t: 'flag' },
    ];
    for (const r of replacements) {
      const v = swapPlate(island(), r);
      const before = JSON.parse(JSON.stringify(v)) as Item[];
      const out = cullHidden(v);
      expect(at(out, 0, 0, -1), r.t).toBe(true);
      expect(at(out, 0, 0, -2), `${r.t}: (0,0,-2) is still covered by the cliff above it`).toBe(false);
      expect(v).toEqual(before);
    }
  });

  it.each(['robot', 'flag', 'slamp', 'lamp'] as const)('a %s on any of the three sides does not cover a cliff', (t) => {
    const sides: [number, number, number][] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (const [dx, dy, dz] of sides) {
      const v: Item[] = [{ x: 0, y: 0, z: 0, t: 'cliff' }];
      for (const [ex, ey, ez] of sides) v.push(ex === dx && ey === dy && ez === dz ? { x: ex, y: ey, z: ez, t } : { x: ex, y: ey, z: ez, t: 'base' });
      expect(cullHidden(v), `${t} at +(${dx},${dy},${dz})`).toHaveLength(4);
    }
  });

  it.each(STYLE_KEYS)('a %s on all three sides covers a cliff', (t) => {
    const v: Item[] = [
      { x: 0, y: 0, z: 0, t: 'cliff' },
      { x: 1, y: 0, z: 0, t },
      { x: 0, y: 1, z: 0, t },
      { x: 0, y: 0, z: 1, t },
    ];
    expect(cullHidden(v)).toEqual(v.slice(1));
  });

  it('keeps a cliff when any one of the three sides is open', () => {
    const full: Item[] = [
      { x: 0, y: 0, z: 0, t: 'cliff' },
      { x: 1, y: 0, z: 0, t: 'base' },
      { x: 0, y: 1, z: 0, t: 'base' },
      { x: 0, y: 0, z: 1, t: 'base' },
    ];
    expect(cullHidden(full)).toHaveLength(3);
    for (let skip = 1; skip < 4; skip++) {
      const v = full.filter((_, i) => i !== skip);
      expect(cullHidden(v), `open side ${skip}`).toEqual(v);
    }
  });

  it('needs an integer y as well as an integer x for a block to cover (05 checks only x)', () => {
    // a cliff at a fractional y whose three neighbours all have the matching fractional y: 05 sees them as solid
    const v: Item[] = [
      { x: 0, y: 0.5, z: 0, t: 'cliff' },
      { x: 1, y: 0.5, z: 0, t: 'base' },
      { x: 0, y: 1.5, z: 0, t: 'base' },
      { x: 0, y: 0.5, z: 1, t: 'base' },
    ];
    expect(cullHidden(v)).toEqual(v);
    // the same scene at integer y is covered
    const whole = v.map((it) => ({ ...it, y: it.y - 0.5 }));
    expect(cullHidden(whole)).toEqual(whole.slice(1));
  });

  it('a block at a fractional x does not cover a cliff either', () => {
    const v: Item[] = [
      { x: 0, y: 0, z: 0, t: 'cliff' },
      { x: 1.5, y: 0, z: 0, t: 'base' },
      { x: 0, y: 1, z: 0, t: 'base' },
      { x: 0, y: 0, z: 1, t: 'base' },
    ];
    expect(cullHidden(v)).toEqual(v);
  });

  it('only ever drops cliffs, even when a block is fully surrounded', () => {
    const v: Item[] = [
      { x: 0, y: 0, z: 0, t: 'base' },
      { x: 1, y: 0, z: 0, t: 'base' },
      { x: 0, y: 1, z: 0, t: 'base' },
      { x: 0, y: 0, z: 1, t: 'base' },
      { x: 0, y: 0, z: -1, t: 'floor' },
      { x: 0, y: 0, z: -2, t: 'robot' },
    ];
    expect(cullHidden(v)).toEqual(v);
  });

  it('handles negative coordinates', () => {
    const v: Item[] = [
      { x: -2, y: -3, z: -1, t: 'cliff' },
      { x: -1, y: -3, z: -1, t: 'cliff' },
      { x: -2, y: -2, z: -1, t: 'cliff' },
      { x: -2, y: -3, z: 0, t: 'base' },
    ];
    expect(cullHidden(v)).toEqual(v.slice(1));
  });

  it('matches the 05 cull on scenes without lamps and fractional y', () => {
    const r = rng(9, 4, 1);
    const types: ItemType[] = ['cliff', 'cliff', 'cliff', 'base', 'park', 'robot', 'flag', 'slamp', 'floor'];
    for (let n = 0; n < 40; n++) {
      const v: Item[] = [];
      for (let i = 0; i < 90; i++) {
        const t = types[Math.floor(r() * types.length)]!;
        const fractional = t === 'flag' || r() > 0.93;
        v.push({ x: Math.floor(r() * 4) + (fractional ? 0.15 : 0), y: Math.floor(r() * 4), z: Math.floor(r() * 4) - 1, t });
      }
      expect(cullHidden(v), `random scene ${n}`).toEqual(cull05(JSON.parse(JSON.stringify(v)) as Item[]));
    }
  });

  it('differs from 05 in the two deliberate ways: lamps are not solid and y must be an integer', () => {
    const lampCover: Item[] = [
      { x: 0, y: 0, z: 0, t: 'cliff' },
      { x: 1, y: 0, z: 0, t: 'base' },
      { x: 0, y: 1, z: 0, t: 'base' },
      { x: 0, y: 0, z: 1, t: 'lamp' },
    ];
    expect(cull05(lampCover)).toHaveLength(3); // 05 predates lamps and counts one as solid
    expect(cullHidden(lampCover)).toHaveLength(4);
    const fractionalY: Item[] = [
      { x: 0, y: 0.5, z: 0, t: 'cliff' },
      { x: 1, y: 0.5, z: 0, t: 'base' },
      { x: 0, y: 1.5, z: 0, t: 'base' },
      { x: 0, y: 0.5, z: 1, t: 'base' },
    ];
    expect(cull05(fractionalY)).toHaveLength(3); // 05 checks only x
    expect(cullHidden(fractionalY)).toHaveLength(4);
  });
});

describe('toElementPoint', () => {
  const vb: ViewBox = { x: -10, y: -20, w: 200, h: 100 };

  it('scales by elementWidth / viewBox.w from the viewBox origin', () => {
    expect(toElementPoint(vb, 100, [10, 0])).toEqual([10, 10]);
  });

  it('maps the viewBox origin to (0, 0) and the far corner to (width, width * h / w)', () => {
    expect(toElementPoint(vb, 100, [-10, -20])).toEqual([0, 0]);
    expect(toElementPoint(vb, 100, [190, 80])).toEqual([100, 50]);
    expect(toElementPoint(vb, 300, [190, 80])).toEqual([300, 150]);
  });

  it('does not scale when the element is as wide as the viewBox, and enlarges when it is wider', () => {
    expect(toElementPoint(vb, 200, [10, 30])).toEqual([20, 50]);
    expect(toElementPoint(vb, 400, [10, 30])).toEqual([40, 100]);
  });

  it('scales both axes by the width ratio, whatever the viewBox height is', () => {
    expect(toElementPoint({ ...vb, h: 7 }, 50, [30, 60])).toEqual(toElementPoint({ ...vb, h: 999 }, 50, [30, 60]));
    expect(toElementPoint({ ...vb, h: 7 }, 50, [30, 60])).toEqual([10, 20]);
  });

  it('keeps fractional and negative results', () => {
    expect(toElementPoint({ x: 3, y: 4, w: 8, h: 8 }, 2, [1, 0.5])).toEqual([-0.5, -0.875]);
  });

  it('matches the 05 toScreen', () => {
    const cases: [ViewBox, number, Point][] = [
      [vb, 100, [10, 0]],
      [{ x: -37.5, y: -120.25, w: 311.7, h: 402.2 }, 233, [41.2, -3.3]],
      [{ x: 0, y: 0, w: 640, h: 480 }, 320, [123.45, 678.9]],
    ];
    for (const [box, width, p] of cases) {
      const svg = {
        getAttribute: () => `${box.x} ${box.y} ${box.w} ${box.h}`,
        style: { width: `${width}px` },
      };
      const [ex, ey] = toScreen05(svg, p);
      const [ax, ay] = toElementPoint(box, width, p);
      expect(ax).toBeCloseTo(ex, 9);
      expect(ay).toBeCloseTo(ey, 9);
    }
  });

  it('places a projected block on the rendered svg: the scene corners land on the element corners', () => {
    const items: Item[] = [{ x: 0, y: 0, z: 0, t: 'base' }, { x: 2, y: 1, z: 1, t: 'base' }];
    const { viewBox } = render({ items, u: 30 }, LIGHT);
    const width = viewBox.w * 1.5;
    expect(toElementPoint(viewBox, width, [viewBox.x, viewBox.y])).toEqual([0, 0]);
    const [cx, cy] = toElementPoint(viewBox, width, [viewBox.x + viewBox.w, viewBox.y + viewBox.h]);
    expect(cx).toBeCloseTo(width, 9);
    expect(cy).toBeCloseTo(viewBox.h * 1.5, 9);
    const [px, py] = toElementPoint(viewBox, width, project(1, 1, 1, 30));
    expect(px).toBeCloseTo((project(1, 1, 1, 30)[0] - viewBox.x) * 1.5, 9);
    expect(py).toBeCloseTo((project(1, 1, 1, 30)[1] - viewBox.y) * 1.5, 9);
  });
});
