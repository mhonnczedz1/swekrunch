import { rng } from '../core/rng.ts';
import { project } from '../core/project.ts';
import type { DimensionLabels, Item, ItemType, RenderLayers, Scene, Tag, Theme, Tracker, Vec3 } from '../core/types.ts';
import type { ReferenceOptions } from './parity.ts';

export interface FixtureThemes {
  /** The theme under test. */
  port: Theme;
  /** The adapted reference theme. */
  ref: Theme;
}

export interface Fixture {
  name: string;
  build(themes: FixtureThemes): {
    scene: Scene;
    layers?: RenderLayers;
    reference: { items: Item[]; u: number; o: ReferenceOptions };
  };
}

export const YARD_DIMENSIONS: DimensionLabels = { along: 'UNIT 1-5 · 14 LESSONS · 6 BUILT', across: 'COURSE 1 OF 5' };

type Lesson = readonly [title: string, level: number | null, due?: 'due'];
interface Unit {
  lessons: readonly Lesson[];
  landmark?: boolean;
}

/** The 07 `islandScene`: a 3 by 3 island with one lesson per column. `k` is 'A' (light) or 'B' (dark). */
function islandScene(un: Unit, k: 'A' | 'B'): { v: Item[]; spots: Vec3[] } {
  const v: Item[] = [];
  const spots: Vec3[] = [];
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) {
    v.push({ x, y, z: -1, t: 'cliff' }, { x, y, z: 0, t: (x === 0 && y === 2) || (x === 2 && y === 0) ? 'park' : 'base' });
  }
  const ground = (x: number, y: number): Item => v.find((it) => it.x === x && it.y === y && it.z === 0)!;
  un.lessons.forEach(([, h, due], i) => {
    const x = i, y = 1;
    if (h === null) {
      if (k === 'A') ground(x, y).t = 'lot';
      else { v.push({ x, y, z: 1, t: 'locked' }); if (i === 1) v.push({ x, y, z: 2, t: 'rust' }); }
      spots.push([x, y, k === 'A' ? 1 : i === 1 ? 3 : 2]);
      return;
    }
    if (h === 0) { v.push({ x, y, z: 1, t: 'build' }); spots.push([x, y, 2]); return; }
    for (let z = 1; z <= h; z++) v.push({ x, y, z, t: z < h ? 'floor' : due ? 'fading' : h === 3 ? 'roofM' : 'roof' });
    spots.push([x, y, h + 1]);
  });
  if (un.landmark) {
    if (k === 'A') ground(2, 1).t = 'lot'; else v.push({ x: 2, y: 1, z: 1, t: 'rust' });
    v.push({ x: 2.15, y: 1.15, z: 1, t: 'flag' });
  }
  return { v, spots };
}

const kOf = (th: Theme): 'A' | 'B' => (th.name === 'light' ? 'A' : 'B');

function island(name: string, un: Unit): Fixture {
  return {
    name,
    build({ port, ref }) {
      const a = islandScene(un, kOf(port));
      const b = islandScene(un, kOf(ref));
      return {
        scene: { items: a.v, u: 30, pad: 0.35, bounds: a.spots.map(([x, y, z]) => [x, y, z + 1.4] as const) },
        reference: {
          items: b.v,
          u: 30,
          o: {
            pad: 0.35,
            over: (u, track) => { b.spots.forEach((s) => track([project(s[0], s[1], s[2] + 1.4, u)])); return ''; },
          },
        },
      };
    },
  };
}

const NOT_STARTED = [['a', null], ['b', null], ['c', null]] as const satisfies readonly Lesson[];

// The 04 `districtScene` in its starting state.
const PATH = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [2, 2], [1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [4, 4], [4, 3]] as const;
const DISTRICT_UNITS = ['Arrays', 'Arrays', 'Arrays', 'Big-O', 'Big-O', 'Big-O', 'Hash Maps', 'Hash Maps', 'Hash Maps', 'Trees', 'Trees', 'Trees', 'Graphs', 'Graphs'];
const LANDMARK = [3, 3] as const;
const DISTRICT = { cur: 6, lv: { 0: 3, 1: 2, 2: 2, 3: 1, 4: 2, 5: 1 } as Record<number, number>, fade: [3] };

function districtScene(k: 'A' | 'B'): Item[] {
  const v: Item[] = [];
  for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) {
    if (y === 5 || x === 5) { v.push({ x, y, z: 0, t: 'road', dir: x === 5 && y === 5 ? '' : y === 5 ? 'x' : 'y' }); continue; }
    v.push({ x, y, z: 0, t: [[1, 1], [2, 1], [0, 3], [0, 1]].some(([a, b]) => a === x && b === y) ? 'park' : 'base' });
  }
  if (k === 'B') [[5, 1], [5, 3], [1, 5], [3, 5]].forEach(([x, y]) => v.push({ x, y, z: 1, t: 'slamp' }));
  PATH.forEach(([x, y], i) => {
    if (i === DISTRICT.cur) { v.push({ x, y, z: 1, t: 'build' }); return; }
    if (i > DISTRICT.cur) {
      if (k === 'A') { v.find((it) => it.x === x && it.y === y && it.z === 0)!.t = 'lot'; return; }
      v.push({ x, y, z: 1, t: 'locked' });
      if (i % 3 === 0) v.push({ x, y, z: 2, t: 'rust' });
      return;
    }
    const h = DISTRICT.lv[i] || 1;
    for (let z = 1; z <= h; z++) v.push({ x, y, z, t: z < h ? 'floor' : DISTRICT.fade.includes(i) ? 'fading' : h === 3 ? 'roofM' : 'roof' });
  });
  return v;
}

const districtSpot = (i: number | 'landmark'): Vec3 =>
  i === 'landmark' ? [LANDMARK[0], LANDMARK[1], 5] : [PATH[i]![0], PATH[i]![1], (i < DISTRICT.cur ? DISTRICT.lv[i] || 1 : 1) + 1];

const districtOver = (u: number, track: Tracker): string => {
  for (const i of [...PATH.map((_, n) => n), 'landmark' as const]) {
    const w = districtSpot(i);
    const p = project(w[0], w[1], w[2] + 1.6, u);
    track([[p[0] - u, p[1]], [p[0] + u, p[1]]]);
  }
  return '';
};

// The 06 finish island.
function finishItems(): Item[] {
  const v: Item[] = [];
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) {
    v.push({ x, y, z: -1, t: 'cliff' }, { x, y, z: 0, t: (x === 0 && y === 2) || (x === 2 && y === 0) ? 'park' : 'base' });
  }
  [[0, 2], [1, 2], [2, 1]].forEach(([x, h]) => { for (let z = 1; z <= h!; z++) v.push({ x: x!, y: 1, z, t: z < h! ? 'floor' : 'roof' }); });
  v.push({ x: 2, y: 1, z: 2, t: 'robot' });
  return v;
}

// The 06 See it scene: five buckets, bucket 2 hot with a stack of three.
function seeItems(): Item[] {
  const v: Item[] = [];
  const hot = 2;
  const stack: Record<number, number> = {};
  for (let i = 0; i < 5; i++) v.push({ x: i, y: 0, z: 0, t: hot === i ? 'lot' : 'base' });
  [['cat', 2], ['dog', 2], ['owl', 3], ['elk', 2]].forEach(([, b]) => {
    const bucket = b as number;
    const z = (stack[bucket] = (stack[bucket] || 0) + 1);
    v.push({ x: bucket, y: 0, z, t: hot === bucket ? 'current' : 'learned' });
  });
  return v;
}

const plain = (name: string, items: () => Item[], u: number, pad: number | undefined): Fixture => ({
  name,
  build: () => ({
    scene: { items: items(), u, pad },
    reference: { items: items(), u, o: pad === undefined ? {} : { pad } },
  }),
});

const feedback = (name: string, t: ItemType): Fixture =>
  plain(name, () => [{ x: 0, y: 0, z: 0, t }, { x: 0, y: 0, z: 1, t: 'robot' }], 26, 0.25);

const YARD_TAG: Tag = { x: 2, y: 2, z: 2.6, text: 'Unit · Hash Maps' };
const yardBase = (): Item[] => {
  const v: Item[] = [];
  for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) v.push({ x, y, z: 0, t: 'base' });
  return v;
};

export const FIXTURES: readonly Fixture[] = [
  island('island-hash-maps', { lessons: [['a', 2], ['b', 1], ['c', 0]] }),
  island('island-not-started', { lessons: NOT_STARTED }),
  island('island-due', { lessons: [['a', 1, 'due'], ['b', 2], ['c', 1]] }),
  island('island-landmark', { lessons: [['a', null], ['b', null]], landmark: true }),
  {
    name: 'district',
    build({ port, ref }) {
      const tag: Tag = { x: PATH[DISTRICT.cur]![0], y: PATH[DISTRICT.cur]![1], z: 3.6, text: `Unit · ${DISTRICT_UNITS[DISTRICT.cur]}` };
      return {
        scene: { items: districtScene(kOf(port)), u: 30, pad: 0.3, tags: [tag] },
        layers: { under: port.name === 'light' ? port.under : undefined, over: districtOver },
        reference: {
          items: districtScene(kOf(ref)),
          u: 30,
          o: { pad: 0.3, under: ref.name === 'light' ? ref.under : () => '', over: districtOver, tags: [tag] },
        },
      };
    },
  },
  plain('finish', finishItems, 40, 0.4),
  plain('see-buckets', seeItems, 34, 0.5),
  feedback('feedback-right', 'learned'),
  feedback('feedback-wrong', 'lot'),
  {
    name: 'yard',
    build({ port, ref }) {
      const a = yardBase();
      port.decor(a, () => true);
      const b = yardBase();
      ref.decor(b, () => true);
      return {
        scene: { items: a, u: 34, tags: [YARD_TAG] },
        layers: { under: port.under, over: (u, track) => port.over(u, track, YARD_DIMENSIONS) },
        reference: {
          items: b,
          u: 34,
          o: { under: ref.under, over: (u, track) => ref.over(u, track, YARD_DIMENSIONS), tags: [YARD_TAG] },
        },
      };
    },
  },
  {
    name: 'every-style',
    build({ port, ref }) {
      const row = (): Item[] => {
        const types: ItemType[] = [...(Object.keys(ref.styles) as ItemType[]), 'robot', 'flag', 'slamp'];
        if (port.name === 'dark') types.push('lamp');
        return types.map((t, i) => ({ x: i, y: 0, z: 0, t }));
      };
      return { scene: { items: row(), u: 30 }, reference: { items: row(), u: 30, o: {} } };
    },
  },
];

/** Item types both reference themes define. */
const SHARED_TYPES: readonly ItemType[] = [
  'base', 'locked', 'learned', 'current', 'mastered', 'fading', 'lot', 'floor', 'roof', 'roofM', 'build', 'road',
  'park', 'cliff', 'flag', 'slamp', 'robot',
];

function randomFixture(n: number): Fixture {
  const items = (): Item[] => {
    const r = rng(n, 4, 4);
    return Array.from({ length: 30 }, () => ({
      x: Math.floor(r() * 6),
      y: Math.floor(r() * 6),
      z: Math.floor(r() * 4),
      t: SHARED_TYPES[Math.floor(r() * SHARED_TYPES.length)]!,
    }));
  };
  return plain(`random-${n}`, items, 30, undefined);
}

export const PARITY_CASES: readonly Fixture[] = [
  ...FIXTURES,
  ...Array.from({ length: 50 }, (_, n) => randomFixture(n)),
];
