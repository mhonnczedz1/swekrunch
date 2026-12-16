// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { buildPathModel, islandScene } from '@/features/path';
import type { PathModel, Vec3 } from '@/features/path';
import { fixtureContent, lessonsFixture, makeUnit, masteryFrom } from '@/features/path/testing/fixtures';
import { ev, resetFixtures } from '@/store/testing/fixtures';
import { hopHeight } from '@/engine';
import { HOP_CLEARANCE, hopHeightOver, swekSpot } from './spot';

beforeEach(resetFixtures);

const done = (lesson: string) => ev('lesson.done', { lesson });
const step = (lesson: string) => ev('lesson.step', { lesson, stepId: 's1', stepKind: 'read' });

type Events = Parameters<typeof lessonsFixture>[0];

function setup(events: Events = [], mastery = masteryFrom({}), theme: 'light' | 'dark' = 'light') {
  const model = buildPathModel(fixtureContent(), { lessons: lessonsFixture(events), mastery });
  const scenes = model.units.map((u) => islandScene(u, theme));
  return { model, scenes };
}

const allDone = () =>
  ['arr-1', 'arr-2', 'arr-3', 'bo-1', 'bo-2', 'bo-3', 'hm-1', 'hm-2', 'hm-3', 'tr-1', 'tr-2', 'tr-3', 'gr-1', 'gr-2',
    'tp-1', 'tp-2', 'tp-3', 'sw-1', 'sw-2', 'sw-3'].map(done);

describe('swekSpot', () => {
  it('with no events, he stands on the first lesson of the first unit (a lot in light)', () => {
    const { model, scenes } = setup();
    const spot = swekSpot(model, scenes)!;
    expect(spot.unitId).toBe('arrays');
    expect(spot.homeLessonId).toBe('arr-1');
    expect(spot.home).toEqual([0, 1, 1]);
    expect(spot.targets).toEqual([]);
  });

  it('on dark scrap the home is one block higher', () => {
    const { model, scenes } = setup([], masteryFrom({}), 'dark');
    expect(swekSpot(model, scenes)!.home).toEqual([0, 1, 2]);
  });

  it('the 07 state: home on the in-progress third lesson, targets are the built tops in lesson order', () => {
    const { model, scenes } = setup(
      [done('hm-1'), done('hm-2'), step('hm-3')],
      masteryFrom({ 'hm-1': { level: 2 }, 'hm-2': { level: 1 } }),
    );
    const spot = swekSpot(model, scenes)!;
    expect(spot.unitId).toBe('hash-maps');
    expect(spot.homeLessonId).toBe('hm-3');
    expect(spot.home).toEqual([2, 1, 2]);
    expect(spot.targets).toEqual([[0, 1, 3], [1, 1, 2]]);
    const scene = scenes.find((s) => s.unitId === 'hash-maps')!;
    expect(spot.tops).toEqual(scene.buildings.map((b) => b.top));
    expect(spot.tops).toHaveLength(3);
  });

  it('with every lesson built, he stands on the last building of the last unit', () => {
    const { model, scenes } = setup(allDone());
    const spot = swekSpot(model, scenes)!;
    const scene = scenes.find((s) => s.unitId === 'sliding-window')!;
    expect(spot.unitId).toBe('sliding-window');
    expect(spot.home).toEqual(scene.buildings[2]!.top);
    expect(spot.targets).toEqual([scene.buildings[0]!.top, scene.buildings[1]!.top]);
  });

  it('nowhere to hop: a here unit with only its own lesson in progress has no targets', () => {
    const unit = makeUnit([['hm-1', { kind: 'built', level: 1, due: false }], ['hm-2', { kind: 'in-progress' }], ['hm-3', { kind: 'not-started' }]], {
      id: 'hash-maps',
      here: true,
    });
    const lonely = makeUnit([['hm-3', { kind: 'in-progress' }]], { id: 'hash-maps', here: true });
    const model: PathModel = { courses: [], units: [lonely], here: { unitId: 'hash-maps', lessonId: 'hm-3' } };
    const spot = swekSpot(model, [islandScene(lonely, 'light')])!;
    expect(spot.targets).toEqual([]);
    expect(spot.home).toEqual(spot.tops[0]);
    const model2: PathModel = { courses: [], units: [unit], here: { unitId: 'hash-maps', lessonId: 'hm-2' } };
    expect(swekSpot(model2, [islandScene(unit, 'light')])!.targets).toHaveLength(1);
  });

  it('returns null for an empty model', () => {
    const empty: PathModel = { courses: [], units: [], here: null };
    expect(swekSpot(empty, [])).toBeNull();
  });

  it('returns null when the here unit has no scene', () => {
    const { model, scenes } = setup();
    expect(swekSpot(model, scenes.filter((s) => s.unitId !== 'arrays'))).toBeNull();
  });
});

describe('hopHeightOver', () => {
  it('is the engine formula with nothing in the way', () => {
    expect(hopHeightOver([2, 1, 2], [1, 1, 3], [])).toBeCloseTo(1.4);
    expect(HOP_CLEARANCE).toBe(0.1);
  });

  it('a lower building between does not raise it', () => {
    expect(hopHeightOver([0, 1, 3], [2, 1, 2], [[1, 1, 2]])).toBeCloseTo(0.9);
  });

  it('clears a taller building in the middle, in both directions', () => {
    const tops: Vec3[] = [[0, 1, 2], [1, 1, 4], [2, 1, 2]];
    const h = hopHeightOver([2, 1, 2], [0, 1, 2], tops);
    expect(h).toBeCloseTo(2.8);
    expect(hopHeightOver([0, 1, 2], [2, 1, 2], tops)).toBeCloseTo(h);
    for (const x of [0.5, 1.5]) {
      const t = (2 - x) / 2;
      const z = 2 + 4 * h * t * (1 - t);
      expect(z).toBeGreaterThanOrEqual(4.1 - 1e-9);
    }
  });

  it('ignores tops on another row or outside the segment', () => {
    const base = hopHeightOver([2, 1, 2], [0, 1, 2], []);
    expect(hopHeightOver([2, 1, 2], [0, 1, 2], [[1, 2, 9]])).toBe(base);
    expect(hopHeightOver([2, 1, 2], [0, 1, 2], [[3, 1, 9], [-1, 1, 9], [0, 1, 9], [2, 1, 9]])).toBe(base);
  });
});

describe('hopHeightOver against the engine', () => {
  it('with no buildings in the way it equals the engine hopHeight for every pair of 07 hash-maps tops', () => {
    const { scenes } = setup([done('hm-1'), done('hm-2'), step('hm-3')], masteryFrom({ 'hm-1': { level: 2 }, 'hm-2': { level: 1 } }));
    const tops = scenes.find((s) => s.unitId === 'hash-maps')!.buildings.map((b) => b.top);
    expect(tops).toHaveLength(3);
    for (const a of tops) for (const b of tops) expect(hopHeightOver(a, b, [])).toBe(hopHeight(a, b));
  });
});
