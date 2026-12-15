// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Catalog } from '@/content/types';
import { ev, resetFixtures } from '@/store/testing/fixtures';
import { buildPathModel, noMastery } from './model';
import type { BuildingState, PathModel } from './model';
import {
  FIXTURE_CATALOG,
  fixtureContent,
  lessonsFixture,
  masteryFrom,
  thirtyUnitCatalog,
} from './testing/fixtures';

beforeEach(resetFixtures);

const DS_LESSONS = ['arr-1', 'arr-2', 'arr-3', 'bo-1', 'bo-2', 'bo-3', 'hm-1', 'hm-2', 'hm-3', 'tr-1', 'tr-2', 'tr-3', 'gr-1', 'gr-2'];
const CP_LESSONS = ['tp-1', 'tp-2', 'tp-3', 'sw-1', 'sw-2', 'sw-3'];

const done = (lesson: string) => ev('lesson.done', { lesson });
const step = (lesson: string) => ev('lesson.step', { lesson, stepId: 's1', stepKind: 'read' });

function modelFor(events: Parameters<typeof lessonsFixture>[0] = [], catalog: Catalog = FIXTURE_CATALOG, mastery = noMastery): PathModel {
  return buildPathModel(fixtureContent(catalog), { lessons: lessonsFixture(events, catalog), mastery });
}

const unitById = (model: PathModel, id: string) => {
  const unit = model.units.find((u) => u.id === id);
  if (!unit) throw new Error(`no unit ${id}`);
  return unit;
};

const stateOf = (model: PathModel, lessonId: string): BuildingState => {
  for (const unit of model.units) {
    const found = unit.lessons.find((l) => l.id === lessonId);
    if (found) return found.state;
  }
  throw new Error(`no lesson ${lessonId}`);
};

/** The fixture catalog with one unit's lesson list replaced. */
function withUnitLessons(catalog: Catalog, unitId: string, lessons: string[]): Catalog {
  return { ...catalog, units: catalog.units.map((u) => (u.id === unitId ? { ...u, lessons } : u)) };
}

describe('fixtures', () => {
  it('FIXTURE_CATALOG has the 07 shape', () => {
    expect(FIXTURE_CATALOG.path.courses).toEqual(['ds', 'cp']);
    expect(FIXTURE_CATALOG.courses.find((c) => c.id === 'ds')?.units).toEqual(['arrays', 'big-o', 'hash-maps', 'trees', 'graphs']);
    expect(FIXTURE_CATALOG.courses.find((c) => c.id === 'cp')?.units).toEqual(['two-pointers', 'sliding-window']);
    expect(FIXTURE_CATALOG.lessons.map((l) => l.id)).toEqual([...DS_LESSONS, ...CP_LESSONS]);
    expect(FIXTURE_CATALOG.units.find((u) => u.id === 'hash-maps')?.lessons).toEqual(['hm-1', 'hm-2', 'hm-3']);
    expect(FIXTURE_CATALOG.units.find((u) => u.id === 'graphs')?.lessons).toEqual(['gr-1', 'gr-2']);
  });

  it('thirtyUnitCatalog has 30 units of 3 lessons over 4 courses', () => {
    const catalog = thirtyUnitCatalog();
    expect(catalog.courses).toHaveLength(4);
    expect(catalog.units).toHaveLength(30);
    expect(catalog.units.every((u) => u.lessons.length === 3)).toBe(true);
    expect(catalog.lessons).toHaveLength(90);
    expect(new Set(catalog.lessons.map((l) => l.id)).size).toBe(90);
    expect(fixtureContent(catalog).lessonsInPathOrder()).toHaveLength(90);
  });
});

describe('buildPathModel with no events', () => {
  const model = modelFor();

  it('draws both courses, numbered', () => {
    expect(model.courses).toHaveLength(2);
    expect(model.courses.map((c) => [c.id, c.title, c.number, c.of])).toEqual([
      ['ds', 'Data Structures', 1, 2],
      ['cp', 'Core Patterns', 2, 2],
    ]);
    expect(model.courses.map((c) => [c.built, c.total])).toEqual([
      [0, 14],
      [0, 6],
    ]);
  });

  it('draws 7 units with index 0 to 6, and the courses hold the same units', () => {
    expect(model.units.map((u) => u.id)).toEqual(['arrays', 'big-o', 'hash-maps', 'trees', 'graphs', 'two-pointers', 'sliding-window']);
    expect(model.units.map((u) => u.index)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(model.courses.flatMap((c) => c.units)).toEqual(model.units);
    expect(model.units.map((u) => u.courseId)).toEqual(['ds', 'ds', 'ds', 'ds', 'ds', 'cp', 'cp']);
  });

  it('has every lesson not started', () => {
    for (const unit of model.units) {
      expect(unit.built).toBe(0);
      for (const lesson of unit.lessons) expect(lesson.state).toEqual({ kind: 'not-started' });
    }
  });

  it('gives a unit the exact documented shape', () => {
    expect(model.units[0]).toEqual({
      id: 'arrays',
      courseId: 'ds',
      title: 'Arrays',
      index: 0,
      lessons: [
        { id: 'arr-1', title: 'What an array really is', state: { kind: 'not-started' } },
        { id: 'arr-2', title: 'Two pointers on arrays', state: { kind: 'not-started' } },
        { id: 'arr-3', title: 'Prefix sums', state: { kind: 'not-started' } },
      ],
      built: 0,
      landmark: null,
      here: true,
    });
  });

  it('puts "here" on the first lesson of the first unit', () => {
    expect(model.here).toEqual({ unitId: 'arrays', lessonId: 'arr-1' });
    expect(model.units.filter((u) => u.here).map((u) => u.id)).toEqual(['arrays']);
  });
});

describe('buildPathModel from events', () => {
  it('a lesson step makes that lesson in progress and moves "here" to it', () => {
    const model = modelFor([step('hm-3')]);
    expect(stateOf(model, 'hm-3')).toEqual({ kind: 'in-progress' });
    expect(model.here).toEqual({ unitId: 'hash-maps', lessonId: 'hm-3' });
    expect(model.units.filter((u) => u.here).map((u) => u.id)).toEqual(['hash-maps']);
    expect(stateOf(model, 'hm-1')).toEqual({ kind: 'not-started' });
  });

  it('lesson.done builds a lesson at level 1, not due, and counts it', () => {
    const model = modelFor([done('hm-1')]);
    expect(stateOf(model, 'hm-1')).toEqual({ kind: 'built', level: 1, due: false });
    expect(unitById(model, 'hash-maps').built).toBe(1);
    expect(model.courses[0]).toMatchObject({ built: 1, total: 14 });
    expect(model.courses[1]).toMatchObject({ built: 0, total: 6 });
  });

  it('a passed unit diagnostic builds the whole unit at level 1', () => {
    const model = modelFor([
      ev('quiz.start', { quizId: 'q1', mode: 'diagnostic', scope: { kind: 'unit', course: 'ds', unit: 'arrays' }, questionIds: ['qa'] }),
      ev('quiz.done', { quizId: 'q1', score: 9, passed: true }),
    ]);
    for (const id of ['arr-1', 'arr-2', 'arr-3']) expect(stateOf(model, id)).toEqual({ kind: 'built', level: 1, due: false });
    expect(unitById(model, 'arrays').built).toBe(3);
    expect(model.here).toEqual({ unitId: 'big-o', lessonId: 'bo-1' });
  });

  it('a failed diagnostic builds nothing', () => {
    const model = modelFor([
      ev('quiz.start', { quizId: 'q1', mode: 'diagnostic', scope: { kind: 'unit', course: 'ds', unit: 'arrays' }, questionIds: ['qa'] }),
      ev('quiz.done', { quizId: 'q1', score: 3, passed: false }),
    ]);
    expect(unitById(model, 'arrays').built).toBe(0);
  });
});

describe('mastery', () => {
  it('uses the lookup for a built lesson', () => {
    const mastery = masteryFrom({ 'hm-1': { level: 3, due: true } });
    const model = modelFor([done('hm-1'), done('hm-2')], FIXTURE_CATALOG, mastery);
    expect(stateOf(model, 'hm-1')).toEqual({ kind: 'built', level: 3, due: true });
    expect(stateOf(model, 'hm-2')).toEqual({ kind: 'built', level: 1, due: false });
  });

  it('is never called for lessons that are not built', () => {
    const spy = vi.fn((id: string) => (id === 'hm-1' ? { level: 2 as const, due: false } : null));
    const model = modelFor([done('hm-1'), step('hm-2')], FIXTURE_CATALOG, spy);
    expect(stateOf(model, 'hm-1')).toEqual({ kind: 'built', level: 2, due: false });
    expect(spy.mock.calls.length).toBeGreaterThan(0);
    expect(spy.mock.calls.every(([id]) => id === 'hm-1')).toBe(true);
  });

  it('noMastery answers null for everything', () => {
    expect(noMastery('hm-1')).toBeNull();
    expect(noMastery('anything')).toBeNull();
  });
});

describe('course landmarks', () => {
  it('only graphs and sliding-window have one, planned at first', () => {
    const model = modelFor();
    expect(model.units.filter((u) => u.landmark !== null).map((u) => [u.id, u.landmark])).toEqual([
      ['graphs', 'planned'],
      ['sliding-window', 'planned'],
    ]);
  });

  it('graphs stays planned until every ds lesson is built, then is raised', () => {
    const almost = modelFor(DS_LESSONS.slice(0, -1).map(done));
    expect(unitById(almost, 'graphs').landmark).toBe('planned');
    const complete = modelFor(DS_LESSONS.map(done));
    expect(unitById(complete, 'graphs').landmark).toBe('raised');
    expect(unitById(complete, 'sliding-window').landmark).toBe('planned');
  });

  it('a unit diagnostic can complete a course too', () => {
    const events = ['arrays', 'big-o', 'hash-maps', 'trees', 'graphs'].flatMap((unit, i) => [
      ev('quiz.start', { quizId: `q${i}`, mode: 'diagnostic', scope: { kind: 'unit', course: 'ds', unit }, questionIds: ['qa'] }),
      ev('quiz.done', { quizId: `q${i}`, score: 9, passed: true }),
    ]);
    expect(unitById(modelFor(events), 'graphs').landmark).toBe('raised');
  });

  it('moves to the last drawn unit when the final unit has nothing to draw', () => {
    const catalog = withUnitLessons(FIXTURE_CATALOG, 'graphs', ['ghost-1']);
    const model = modelFor([], catalog);
    expect(model.units.filter((u) => u.landmark !== null).map((u) => u.id)).toEqual(['trees', 'sliding-window']);
  });
});

describe('content and progress disagree (review focus 1)', () => {
  it('a unit listing an unknown lesson draws only the known ones, and counts match', () => {
    const catalog = withUnitLessons(FIXTURE_CATALOG, 'hash-maps', ['hm-1', 'ghost', 'hm-3']);
    const model = modelFor([done('hm-1')], catalog);
    const unit = unitById(model, 'hash-maps');
    expect(unit.lessons.map((l) => l.id)).toEqual(['hm-1', 'hm-3']);
    expect(unit.built).toBe(1);
    expect(model.courses[0]).toMatchObject({ built: 1, total: 13 });
  });

  it('skips a unit whose lessons are all unknown, and the next unit takes the next index', () => {
    const catalog = withUnitLessons(FIXTURE_CATALOG, 'trees', ['ghost-1', 'ghost-2']);
    const model = modelFor([], catalog);
    expect(model.units.map((u) => [u.id, u.index])).toEqual([
      ['arrays', 0],
      ['big-o', 1],
      ['hash-maps', 2],
      ['graphs', 3],
      ['two-pointers', 4],
      ['sliding-window', 5],
    ]);
    expect(model.courses[0]).toMatchObject({ total: 11 });
  });

  it('draws no banner for a course whose units are all skipped', () => {
    let catalog = withUnitLessons(FIXTURE_CATALOG, 'two-pointers', ['ghost-1']);
    catalog = withUnitLessons(catalog, 'sliding-window', ['ghost-2']);
    const model = modelFor([], catalog);
    expect(model.courses.map((c) => c.id)).toEqual(['ds']);
    expect(model.courses[0]).toMatchObject({ number: 1, of: 1 });
    expect(model.units).toHaveLength(5);
  });

  it('treats a lesson missing from the lessons view as not started', () => {
    const lessons = lessonsFixture([done('hm-1')]);
    const rest = { ...lessons.lessons };
    delete rest['hm-1'];
    const model = buildPathModel(fixtureContent(), { lessons: { ...lessons, lessons: rest }, mastery: noMastery });
    expect(stateOf(model, 'hm-1')).toEqual({ kind: 'not-started' });
    expect(unitById(model, 'hash-maps').built).toBe(0);
  });

  it('leaves out courses that are not on the path', () => {
    const catalog: Catalog = { ...FIXTURE_CATALOG, path: { ...FIXTURE_CATALOG.path, courses: ['cp'] } };
    const model = buildPathModel(fixtureContent(catalog), { lessons: lessonsFixture([]), mastery: noMastery });
    expect(model.courses.map((c) => [c.id, c.number, c.of])).toEqual([['cp', 1, 1]]);
    expect(model.units.map((u) => [u.id, u.index])).toEqual([
      ['two-pointers', 0],
      ['sliding-window', 1],
    ]);
  });

  it('has no "here" when upNext names a lesson that is not drawn', () => {
    const catalog: Catalog = { ...FIXTURE_CATALOG, path: { ...FIXTURE_CATALOG.path, courses: ['cp'] } };
    // The lessons view comes from the full catalog, so upNext is `arr-1`, which the path does not draw.
    const model = buildPathModel(fixtureContent(catalog), { lessons: lessonsFixture([]), mastery: noMastery });
    expect(lessonsFixture([]).upNext).toEqual({ lesson: 'arr-1', reason: 'next' });
    expect(model.here).toBeNull();
    expect(model.units.some((u) => u.here)).toBe(false);
  });
});

describe('everything built, or nothing at all (review focus 2)', () => {
  it('with every lesson built there is no "here"', () => {
    const model = modelFor([...DS_LESSONS, ...CP_LESSONS].map(done));
    expect(model.here).toBeNull();
    expect(model.units.some((u) => u.here)).toBe(false);
    expect(model.units.filter((u) => u.landmark !== null).map((u) => u.landmark)).toEqual(['raised', 'raised']);
    expect(model.courses.map((c) => [c.built, c.total])).toEqual([
      [14, 14],
      [6, 6],
    ]);
  });

  it('an empty list of path courses gives an empty model', () => {
    const catalog: Catalog = { ...FIXTURE_CATALOG, path: { ...FIXTURE_CATALOG.path, courses: [] } };
    const model = buildPathModel(fixtureContent(catalog), { lessons: lessonsFixture([], catalog), mastery: noMastery });
    expect(model).toEqual({ courses: [], units: [], here: null });
  });
});

describe('a long path', () => {
  it('numbers 30 units over 4 courses', () => {
    const catalog = thirtyUnitCatalog();
    const model = modelFor([], catalog);
    expect(model.units.map((u) => u.index)).toEqual(Array.from({ length: 30 }, (_, i) => i));
    expect(model.courses.map((c) => [c.number, c.of, c.units.length, c.total])).toEqual([
      [1, 4, 8, 24],
      [2, 4, 8, 24],
      [3, 4, 7, 21],
      [4, 4, 7, 21],
    ]);
    expect(model.here).toEqual({ unitId: 'u01', lessonId: 'u01-1' });
  });
});
