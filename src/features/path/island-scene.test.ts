// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { THEMES as ENGINE_THEMES, cullHidden, render } from '@/engine';
import { FIXTURES } from '@/engine/testing/fixtures';
import { ISLAND_PAD, ISLAND_U, islandScene, slotLayout } from './island-scene';
import type { IslandBlock, IslandItem, IslandScene } from './island-scene';
import type { BuildingState, LandmarkState, PathUnit } from './model';
import { deepFreeze, makeUnit } from './testing/fixtures';

type Theme = 'light' | 'dark';
const THEMES: Theme[] = ['light', 'dark'];

const NS: BuildingState = { kind: 'not-started' };
const IP: BuildingState = { kind: 'in-progress' };
const built = (level: 1 | 2 | 3, due = false): BuildingState => ({ kind: 'built', level, due });

type Plain = { x: number; y: number; z: number; t: IslandBlock };
const plain = (items: readonly IslandItem[]): Plain[] => items.map(({ x, y, z, t }) => ({ x, y, z, t }));

/**
 * 07-path.html `islandScene`, copied for the 3-wide plate (up to 3 lessons, or 2 lessons plus the
 * landmark, which is where 07 and the slot rule agree). `h`: a number is floors built, 0 is in
 * progress, null is not started. `k` is 07's theme: 'A' light, 'B' dark.
 */
function reference07(lessons: ReadonlyArray<readonly [h: number | null, due?: boolean]>, landmark: boolean, k: 'A' | 'B'): Plain[] {
  const v: Plain[] = [];
  for (let x = 0; x < 3; x++)
    for (let y = 0; y < 3; y++)
      v.push({ x, y, z: -1, t: 'cliff' }, { x, y, z: 0, t: (x === 0 && y === 2) || (x === 2 && y === 0) ? 'park' : 'base' });
  const ground = (x: number, y: number) => v.find((it) => it.x === x && it.y === y && it.z === 0)!;
  lessons.forEach(([h, due], i) => {
    const x = i;
    const y = 1;
    if (h === null) {
      if (k === 'A') ground(x, y).t = 'lot';
      else {
        v.push({ x, y, z: 1, t: 'locked' });
        if (i === 1) v.push({ x, y, z: 2, t: 'rust' });
      }
      return;
    }
    if (h === 0) {
      v.push({ x, y, z: 1, t: 'build' });
      return;
    }
    for (let z = 1; z <= h; z++) v.push({ x, y, z, t: z < h ? 'floor' : due ? 'fading' : h === 3 ? 'roofM' : 'roof' });
  });
  if (landmark) {
    if (k === 'A') ground(2, 1).t = 'lot';
    else v.push({ x: 2, y: 1, z: 1, t: 'rust' });
    v.push({ x: 2.15, y: 1.15, z: 1, t: 'flag' });
  }
  return v;
}

/** The three-lesson unit from 07 with levels 2, 1, and in progress. */
const hashMaps = (): PathUnit => makeUnit([['hm-1', built(2)], ['hm-2', built(1)], ['hm-3', IP]], { id: 'hash-maps', title: 'Hash Maps', index: 2 });

const at = (items: readonly IslandItem[], x: number, y: number, z: number) => items.filter((i) => i.x === x && i.y === y && i.z === z);
const buildingBlocks = (scene: IslandScene, lessonId: string): Plain[] => {
  const ids = new Set(scene.buildings.find((b) => b.lessonId === lessonId)!.itemIds);
  return plain(scene.scene.items.filter((i) => i.id !== undefined && ids.has(i.id)));
};

describe('constants', () => {
  it('uses u 30 and pad 0.35', () => {
    expect(ISLAND_U).toBe(30);
    expect(ISLAND_PAD).toBe(0.35);
  });
});

describe('slotLayout', () => {
  it.each([
    [1, false, { width: 3, lessonX: [1], landmarkX: null }],
    [2, false, { width: 3, lessonX: [0, 1], landmarkX: null }],
    [3, false, { width: 3, lessonX: [0, 1, 2], landmarkX: null }],
    [4, false, { width: 4, lessonX: [0, 1, 2, 3], landmarkX: null }],
    [5, false, { width: 5, lessonX: [0, 1, 2, 3, 4], landmarkX: null }],
    [1, true, { width: 3, lessonX: [0], landmarkX: 1 }],
    [2, true, { width: 3, lessonX: [0, 1], landmarkX: 2 }],
    [3, true, { width: 4, lessonX: [0, 1, 2], landmarkX: 3 }],
    [4, true, { width: 5, lessonX: [0, 1, 2, 3], landmarkX: 4 }],
    [5, true, { width: 6, lessonX: [0, 1, 2, 3, 4], landmarkX: 5 }],
  ] as const)('%i lessons, landmark %s', (lessons, landmark, expected) => {
    expect(slotLayout(lessons, landmark)).toEqual(expected);
  });
});

describe('plate', () => {
  it('lists a cliff at z -1 then the ground at z 0 for each cell, x outer and y inner', () => {
    const { items } = islandScene(makeUnit([['a', NS], ['b', NS], ['c', NS], ['d', NS]]), 'dark').scene;
    const plate = items.slice(0, 4 * 3 * 2);
    expect(plate.map((i) => [i.x, i.y, i.z])).toEqual(
      [0, 1, 2, 3].flatMap((x) => [0, 1, 2].flatMap((y) => [[x, y, -1], [x, y, 0]])),
    );
    expect(plate.filter((i) => i.z === -1).every((i) => i.t === 'cliff')).toBe(true);
  });

  it('puts the parks at (0, 2) and (W - 1, 0)', () => {
    const { items } = islandScene(makeUnit([['a', NS], ['b', NS], ['c', NS], ['d', NS], ['e', NS]]), 'light').scene;
    const parks = items.filter((i) => i.t === 'park').map((i) => [i.x, i.y, i.z]);
    expect(parks).toEqual([[0, 2, 0], [4, 0, 0]]);
  });

  it('is 3 wide for one lesson, which sits at x 1', () => {
    const scene = islandScene(makeUnit([['solo', built(1)]]), 'light');
    expect(scene.buildings[0]!.slot).toEqual([1, 1]);
    expect(Math.max(...scene.scene.items.map((i) => i.x))).toBe(2);
    expect(at(scene.scene.items, 1, 1, 1).map((i) => i.t)).toEqual(['roof']);
  });

  it('makes the plate wider for a landmark after three lessons (the 07 gap)', () => {
    const scene = islandScene(makeUnit([['a', built(1)], ['b', built(1)], ['c', built(1)]], { landmark: 'planned', courseId: 'ds' }), 'light');
    expect(Math.max(...scene.scene.items.map((i) => Math.floor(i.x)))).toBe(3);
    expect(scene.buildings.map((b) => b.slot)).toEqual([[0, 1], [1, 1], [2, 1]]);
    // The landmark takes (3, 1), not the third lesson's cell.
    expect(at(scene.scene.items, 3, 1, 0).map((i) => i.t)).toEqual(['lot']);
    expect(at(scene.scene.items, 2, 1, 1).map((i) => i.t)).toEqual(['roof']);
  });
});

describe('07 parity (ignoring id)', () => {
  type Ref07 = { lessons: Parameters<typeof reference07>[0]; landmark: boolean };
  const cases: Array<[string, PathUnit, Ref07]> = [
    ['hash-maps with levels 2, 1 and in progress', hashMaps(), { lessons: [[2], [1], [0]], landmark: false }],
    ['an unstarted 3-lesson unit', makeUnit([['a', NS], ['b', NS], ['c', NS]]), { lessons: [[null], [null], [null]], landmark: false }],
    [
      'graphs: 2 lessons not started and the planned landmark',
      makeUnit([['gr-1', NS], ['gr-2', NS]], { id: 'graphs', landmark: 'planned' }),
      { lessons: [[null], [null]], landmark: true },
    ],
  ];

  it.each(cases)('%s', (_name, unit, ref) => {
    for (const [theme, k] of [['light', 'A'], ['dark', 'B']] as const) {
      expect(plain(islandScene(unit, theme).scene.items)).toEqual(reference07(ref.lessons, ref.landmark, k));
    }
  });

  it('matches 07 for due and level 3 buildings too', () => {
    const unit = makeUnit([['a', built(3, true)], ['b', built(1, true)], ['c', built(3)]]);
    for (const [theme, k] of [['light', 'A'], ['dark', 'B']] as const) {
      expect(plain(islandScene(unit, theme).scene.items)).toEqual(reference07([[3, true], [1, true], [3]], false, k));
    }
  });
});

describe('building states', () => {
  const tops = (state: BuildingState, theme: Theme, index = 0) => {
    const lessons = [0, 1, 2].map((i) => [`l${i}`, i === index ? state : built(1)] as const);
    const scene = islandScene(makeUnit(lessons), theme);
    return { scene, blocks: buildingBlocks(scene, `l${index}`), building: scene.buildings[index]! };
  };

  it('a level 3 building that is not due is two floors and a mastery roof', () => {
    const { blocks, building } = tops(built(3), 'light');
    expect(blocks.map((b) => [b.z, b.t])).toEqual([[1, 'floor'], [2, 'floor'], [3, 'roofM']]);
    expect(building.top).toEqual([0, 1, 4]);
  });

  it('a level 1 building that is due is a fading block at z 1', () => {
    const { blocks, building } = tops(built(1, true), 'dark');
    expect(blocks.map((b) => [b.z, b.t])).toEqual([[1, 'fading']]);
    expect(building.top).toEqual([0, 1, 2]);
  });

  it('a level 3 building that is due keeps its floors and fades on top', () => {
    const { blocks } = tops(built(3, true), 'light');
    expect(blocks.map((b) => b.t)).toEqual(['floor', 'floor', 'fading']);
  });

  it('level 2 is a floor and a roof, level 1 is a roof', () => {
    expect(tops(built(2), 'light').blocks.map((b) => b.t)).toEqual(['floor', 'roof']);
    expect(tops(built(1), 'light').blocks.map((b) => b.t)).toEqual(['roof']);
  });

  it('in progress is scaffolding at z 1, topped at z 2, in both themes', () => {
    for (const theme of THEMES) {
      const { blocks, building } = tops(IP, theme);
      expect(blocks.map((b) => [b.z, b.t])).toEqual([[1, 'build']]);
      expect(building.top).toEqual([0, 1, 2]);
    }
  });

  it('light not started turns the ground into a lot and tops at z 1', () => {
    const { scene, building } = tops(NS, 'light', 1);
    expect(at(scene.scene.items, 1, 1, 0).map((i) => i.t)).toEqual(['lot']);
    expect(at(scene.scene.items, 1, 1, 1)).toEqual([]);
    expect(building.top).toEqual([1, 1, 1]);
  });

  it('dark not started is a locked block, plus rust for the lesson at index 1', () => {
    const first = tops(NS, 'dark', 0);
    expect(first.blocks.map((b) => [b.z, b.t])).toEqual([[1, 'locked']]);
    expect(first.building.top).toEqual([0, 1, 2]);

    const second = tops(NS, 'dark', 1);
    expect(second.blocks.map((b) => [b.z, b.t])).toEqual([[1, 'locked'], [2, 'rust']]);
    expect(second.building.top).toEqual([1, 1, 3]);

    const third = tops(NS, 'dark', 2);
    expect(third.blocks.map((b) => [b.z, b.t])).toEqual([[1, 'locked']]);
    expect(third.building.top).toEqual([2, 1, 2]);
  });
});

describe('item IDs', () => {
  it('are unique across every case', () => {
    const units = [
      hashMaps(),
      makeUnit([['a', NS], ['b', NS], ['c', NS]]),
      makeUnit([['a', built(3, true)], ['b', IP], ['c', NS], ['d', built(2)]], { landmark: 'planned' }),
      makeUnit([['a', built(3)], ['b', built(3)]], { landmark: 'raised' }),
    ];
    for (const unit of units)
      for (const theme of THEMES) {
        const ids = islandScene(unit, theme).scene.items.flatMap((i) => (i.id === undefined ? [] : [i.id]));
        expect(new Set(ids).size).toBe(ids.length);
      }
  });

  it('gives a built level 2 lesson floorIds for its floor and roof', () => {
    const scene = islandScene(makeUnit([['hm-1', built(2)]]), 'light');
    expect(scene.buildings[0]!.floorIds).toEqual(['b:hm-1:1', 'b:hm-1:2']);
    expect(scene.buildings[0]!.itemIds).toEqual(['b:hm-1:1', 'b:hm-1:2']);
    expect(at(scene.scene.items, 1, 1, 2)[0]!.id).toBe('b:hm-1:2');
  });

  it('includes a fading top in floorIds', () => {
    const scene = islandScene(makeUnit([['hm-1', built(3, true)]]), 'dark');
    expect(scene.buildings[0]!.floorIds).toEqual(['b:hm-1:1', 'b:hm-1:2', 'b:hm-1:3']);
  });

  it('gives the light lot b:<id>:0, which is not a floor', () => {
    const scene = islandScene(makeUnit([['hm-1', NS]]), 'light');
    const lot = scene.scene.items.find((i) => i.t === 'lot')!;
    expect(lot.id).toBe('b:hm-1:0');
    expect(scene.buildings[0]!.floorIds).toEqual([]);
    expect(scene.buildings[0]!.itemIds).toEqual(['b:hm-1:0']);
  });

  it('has empty floorIds for scaffolding and dark scrap, but lists their items', () => {
    const scene = islandScene(makeUnit([['a', IP], ['b', NS]]), 'dark');
    expect(scene.buildings.map((b) => b.floorIds)).toEqual([[], []]);
    expect(scene.buildings.map((b) => b.itemIds)).toEqual([['b:a:1'], ['b:b:1', 'b:b:2']]);
  });

  it('gives plate and cliff items no id, except a lot', () => {
    for (const theme of THEMES) {
      const items = islandScene(hashMaps(), theme).scene.items;
      expect(items.filter((i) => i.z <= 0 && i.t !== 'lot').every((i) => i.id === undefined)).toBe(true);
    }
  });

  it('gives every building block above the ground an id', () => {
    const items = islandScene(hashMaps(), 'dark').scene.items;
    expect(items.filter((i) => i.z >= 1).every((i) => i.id !== undefined)).toBe(true);
  });
});

describe('course landmark', () => {
  const ds = (landmark: LandmarkState) => makeUnit([['gr-1', built(1)], ['gr-2', built(1)]], { id: 'graphs', courseId: 'ds', landmark });

  it('is null when the unit has none', () => {
    expect(islandScene(hashMaps(), 'light').landmark).toBeNull();
  });

  it('planned, light: a lot on the landmark cell and a flag at z 1', () => {
    const scene = islandScene(ds('planned'), 'light');
    expect(scene.landmark).toEqual({ courseId: 'ds', state: 'planned', itemIds: ['lm:ds:0', 'lm:ds:flag'] });
    expect(at(scene.scene.items, 2, 1, 0)[0]).toMatchObject({ t: 'lot', id: 'lm:ds:0' });
    expect(scene.scene.items.find((i) => i.t === 'flag')).toEqual({ x: 2.15, y: 1.15, z: 1, t: 'flag', id: 'lm:ds:flag' });
  });

  it('planned, dark: rust at z 1 and a flag at z 1', () => {
    const scene = islandScene(ds('planned'), 'dark');
    expect(scene.landmark).toEqual({ courseId: 'ds', state: 'planned', itemIds: ['lm:ds:1', 'lm:ds:flag'] });
    expect(at(scene.scene.items, 2, 1, 1)[0]).toMatchObject({ t: 'rust', id: 'lm:ds:1' });
    expect(at(scene.scene.items, 2, 1, 0)[0]!.t).toBe('base');
  });

  it('raised: floors at z 1 to 3, roofM at z 4, and the flag at z 5', () => {
    for (const theme of THEMES) {
      const scene = islandScene(ds('raised'), theme);
      expect(scene.landmark).toEqual({
        courseId: 'ds',
        state: 'raised',
        itemIds: ['lm:ds:1', 'lm:ds:2', 'lm:ds:3', 'lm:ds:4', 'lm:ds:flag'],
      });
      const tail = scene.scene.items.slice(-5);
      expect(tail).toEqual([
        { x: 2, y: 1, z: 1, t: 'floor', id: 'lm:ds:1' },
        { x: 2, y: 1, z: 2, t: 'floor', id: 'lm:ds:2' },
        { x: 2, y: 1, z: 3, t: 'floor', id: 'lm:ds:3' },
        { x: 2, y: 1, z: 4, t: 'roofM', id: 'lm:ds:4' },
        { x: 2.15, y: 1.15, z: 5, t: 'flag', id: 'lm:ds:flag' },
      ]);
      // The ground under it stays plain: no lot when the landmark is raised.
      expect(at(scene.scene.items, 2, 1, 0)[0]!.t).toBe('base');
    }
  });

  it('follows the slot rule: the landmark is after the last lesson', () => {
    const unit = makeUnit([['a', built(1)], ['b', built(1)], ['c', built(1)]], { courseId: 'ds', landmark: 'raised' });
    const tail = islandScene(unit, 'light').scene.items.slice(-5);
    expect(tail.map((i) => i.x)).toEqual([3, 3, 3, 3, 3.15]);
  });

  it('is not part of bounds', () => {
    const scene = islandScene(ds('raised'), 'light');
    expect(scene.scene.bounds).toHaveLength(2);
  });
});

describe('bounds, swekHome and options', () => {
  it('bounds is each building top with z + 1.4', () => {
    for (const theme of THEMES) {
      const scene = islandScene(hashMaps(), theme);
      expect(scene.scene.bounds).toEqual(scene.buildings.map((b) => [b.top[0], b.top[1], b.top[2] + 1.4]));
      expect(scene.scene.bounds).toHaveLength(3);
    }
  });

  it('buildings follow lesson order, with the lesson ID and slot', () => {
    const scene = islandScene(hashMaps(), 'light');
    expect(scene.unitId).toBe('hash-maps');
    expect(scene.buildings.map((b) => [b.lessonId, b.slot])).toEqual([
      ['hm-1', [0, 1]],
      ['hm-2', [1, 1]],
      ['hm-3', [2, 1]],
    ]);
    expect(scene.buildings.map((b) => b.top)).toEqual([[0, 1, 3], [1, 1, 2], [2, 1, 2]]);
  });

  it('swekHome is null unless the unit is the here unit', () => {
    expect(islandScene(hashMaps(), 'light').swekHome).toBeNull();
  });

  // The model marks a unit `here` without naming the lesson, so the scene picks the first
  // in-progress lesson, else the first not-started one. (The model never has both with a built
  // lesson after it that matters here.) Cases below have exactly one candidate.
  it('swekHome is the top of the in-progress lesson in the here unit', () => {
    const unit = makeUnit([['a', built(2)], ['b', IP], ['c', NS]], { here: true });
    for (const theme of THEMES) {
      const scene = islandScene(unit, theme);
      expect(scene.swekHome).toEqual(scene.buildings[1]!.top);
      expect(scene.swekHome).toEqual([1, 1, 2]);
    }
  });

  it('swekHome is the top of the first not-started lesson when none is in progress', () => {
    const unit = makeUnit([['a', built(1)], ['b', NS], ['c', NS]], { here: true });
    const light = islandScene(unit, 'light');
    expect(light.swekHome).toEqual(light.buildings[1]!.top);
    expect(light.swekHome).toEqual([1, 1, 1]);
    const dark = islandScene(unit, 'dark');
    expect(dark.swekHome).toEqual(dark.buildings[1]!.top);
    expect(dark.swekHome).toEqual([1, 1, 3]);
  });

  it('swekHome follows the slot rule for a lone lesson', () => {
    const scene = islandScene(makeUnit([['solo', NS]], { here: true }), 'light');
    expect(scene.swekHome).toEqual([1, 1, 1]);
  });

  it('defaults to u 30 and pad 0.35, and options override them', () => {
    const unit = hashMaps();
    expect(islandScene(unit, 'light').scene).toMatchObject({ u: 30, pad: 0.35 });
    expect(islandScene(unit, 'light', { u: 40, pad: 0.4 }).scene).toMatchObject({ u: 40, pad: 0.4 });
    expect(islandScene(unit, 'light', { u: 40 }).scene).toMatchObject({ u: 40, pad: 0.35 });
  });

  it('puts the same items in the scene whatever the options', () => {
    const unit = hashMaps();
    expect(islandScene(unit, 'dark', { u: 40, pad: 0.4 }).scene.items).toEqual(islandScene(unit, 'dark').scene.items);
  });
});

describe('purity', () => {
  it('does not throw on a deep-frozen unit, and does not change it', () => {
    const unit = deepFreeze(makeUnit([['a', built(3, true)], ['b', IP], ['c', NS]], { landmark: 'raised', here: true }));
    const snapshot = JSON.stringify(unit);
    for (const theme of THEMES) expect(() => islandScene(unit, theme)).not.toThrow();
    expect(JSON.stringify(unit)).toBe(snapshot);
  });

  it('returns a new scene each time', () => {
    const unit = hashMaps();
    expect(islandScene(unit, 'light').scene.items).not.toBe(islandScene(unit, 'light').scene.items);
  });
});

describe('engine fit', () => {
  const cases: [string, PathUnit][] = [
    ['hash-maps', hashMaps()],
    ['not started', makeUnit([['a', NS], ['b', NS], ['c', NS]])],
    ['due', makeUnit([['a', built(1, true)], ['b', built(2)], ['c', built(1)]])],
    ['one lesson', makeUnit([['a', built(3)]])],
    ['five lessons', makeUnit([['a', built(3)], ['b', built(2)], ['c', IP], ['d', NS], ['e', NS]])],
    ['planned landmark', makeUnit([['a', NS], ['b', NS]], { landmark: 'planned' })],
    ['raised landmark', makeUnit([['a', built(3)], ['b', built(3)]], { landmark: 'raised', here: true })],
  ];

  for (const theme of THEMES)
    for (const [name, unit] of cases)
      it(`renders ${name} in ${theme} without throwing`, () => {
        const { scene } = islandScene(unit, theme);
        expect(() => render(scene, ENGINE_THEMES[theme])).not.toThrow();
      });

  const fixture = FIXTURES.find((f) => f.name === 'island-hash-maps')!;
  for (const theme of THEMES)
    it(`hash-maps with levels 2, 1, 0 has the engine fixture's viewBox (${theme})`, () => {
      const unit = makeUnit([['a', built(2)], ['b', built(1)], ['c', IP]]);
      const mine = render(islandScene(unit, theme).scene, ENGINE_THEMES[theme]);
      const fx = fixture.build({ port: ENGINE_THEMES[theme], ref: ENGINE_THEMES[theme] });
      expect(mine.viewBoxAttr).toBe(render(fx.scene, ENGINE_THEMES[theme]).viewBoxAttr);
    });

  it('cullHidden keeps every item with an id', () => {
    for (const theme of THEMES)
      for (const [, unit] of cases) {
        const { items } = islandScene(unit, theme).scene;
        const kept = new Set(cullHidden(items));
        for (const it of items) if (it.id !== undefined) expect(kept.has(it)).toBe(true);
      }
  });
});
