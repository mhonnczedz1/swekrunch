// @vitest-environment node
import { afterAll, describe, expect, it } from 'vitest';
import { ContentNotFoundError, createContentApi } from './api.ts';
import { buildCatalog, buildFaqIndex, buildPool, buildRuleIndex } from './build/emit.ts';
import { EXAMPLE_FIXTURE_FILES, lessonFixture, makeContentTree, mockFixture, removeFixtureTrees } from './build/fixture-tree.ts';
import { loadContent } from './build/load.ts';
import type { ContentApi, ContentLoaders } from './types.ts';

afterAll(removeFixtureTrees);

/**
 * Path order is c2, then c1. c1 holds u1 (l1, l2). c2 holds u2 (l3), listed before u0 (l4).
 * Only l1 has a figures loader. Loaders read the bundle directly and count their calls.
 */
function setup(): { api: ContentApi; calls: string[] } {
  const root = makeContentTree((files) => {
    files['path.yaml'] = { id: 'interview-ready', title: 'Interview ready', courses: ['c2', 'c1'] };
    (files['courses/c1/u1/unit.yaml'] as { lessons: string[] }).lessons = ['l2', 'l1'];
    const add = (course: string, unit: string, id: string, prefix: string): void => {
      const dir = `courses/${course}/${unit}/${id}`;
      files[`${dir}/lesson.yaml`] = lessonFixture(id, prefix);
      files[`${dir}/figures.tsx`] = 'export default {};\n';
      for (const [name, text] of Object.entries(EXAMPLE_FIXTURE_FILES)) files[`${dir}/${name}`] = text;
    };
    add('c1', 'u1', 'l2', 'lg');
    files['courses/c2/course.yaml'] = { id: 'c2', title: 'Course two', summary: 'The second course.', units: ['u2', 'u0'] };
    files['courses/c2/u2/unit.yaml'] = { id: 'u2', title: 'Unit two', lessons: ['l3'] };
    files['courses/c2/u0/unit.yaml'] = { id: 'u0', title: 'Unit zero', lessons: ['l4'] };
    add('c2', 'u2', 'l3', 'lh');
    add('c2', 'u0', 'l4', 'li');
    files['mocks/m1.yaml'] = mockFixture('m1');
    (files['courses/c1/u1/l1/lesson.yaml'] as { questions: unknown[] }).questions = [{ q: 'Why?', a: 'Because.' }];
  });
  const { bundle, issues } = loadContent(root);
  if (bundle === null) throw new Error(`fixture failed to load: ${JSON.stringify(issues)}`);

  const calls: string[] = [];
  const track = <T,>(key: string, value: T) => () => {
    calls.push(key);
    return Promise.resolve(value);
  };
  const loaders: ContentLoaders = {
    lesson: Object.fromEntries(bundle.lessons.map((lesson) => [lesson.id, track(`lesson:${lesson.id}`, lesson)])),
    pool: Object.fromEntries(bundle.courses.map((course) => [course.id, track(`pool:${course.id}`, buildPool(bundle, course.id))])),
    mock: Object.fromEntries(bundle.mocks.map((mock) => [mock.id, track(`mock:${mock.id}`, mock)])),
    faq: track('faq', buildFaqIndex(bundle)),
    rules: track('rules', buildRuleIndex(bundle)),
    figures: { l1: track('figures:l1', {}) },
  };
  return { api: createContentApi(buildCatalog(bundle), loaders), calls };
}

describe('getters', () => {
  const { api } = setup();

  it('finds courses, units, and lessons by ID', () => {
    expect(api.getCourse('c1')?.title).toBe('Course one');
    expect(api.getUnit('u2')).toMatchObject({ id: 'u2', courseId: 'c2' });
    expect(api.getLesson('l3')).toMatchObject({ id: 'l3', unitId: 'u2', courseId: 'c2', questionCount: 15 });
    expect(api.getCourse('nope')).toBeUndefined();
    expect(api.getUnit('nope')).toBeUndefined();
    expect(api.getLesson('constructor')).toBeUndefined();
  });

  it('lists units of a course and lessons of a unit in the order the parent lists them', () => {
    expect(api.unitsOf('c2').map((unit) => unit.id)).toEqual(['u2', 'u0']);
    expect(api.lessonsOf('u1').map((lesson) => lesson.id)).toEqual(['l2', 'l1']);
    expect(api.unitsOf('nope')).toEqual([]);
    expect(api.lessonsOf('nope')).toEqual([]);
  });

  it('lists lessons by path, then course units, then unit lessons', () => {
    expect(api.lessonsInPathOrder().map((lesson) => lesson.id)).toEqual(['l3', 'l4', 'l2', 'l1']);
  });

  it('exposes the catalog totals', () => {
    expect(api.catalog.questionCount).toBe(60);
    expect(api.catalog.mocks).toHaveLength(1);
  });
});

describe('loaders', () => {
  it('loads a lesson, a mock, and the FAQ', async () => {
    const { api } = setup();
    expect((await api.loadLesson('l1')).id).toBe('l1');
    expect((await api.loadMock('m1')).id).toBe('m1');
    expect((await api.loadFaq()).lessons).toEqual([{ q: 'Why?', a: 'Because.', lessonId: 'l1', courseId: 'c1', unitId: 'u1' }]);
  });

  it('loads the rule index', async () => {
    const { api, calls } = setup();
    const rules = await api.loadRules();
    expect(calls).toEqual(['rules']);
    expect(Array.isArray(rules)).toBe(true);
    expect(rules.every((r) => api.getLesson(r.lessonId) !== undefined)).toBe(true);
  });

  it('rejects an unknown lesson or mock with ContentNotFoundError', async () => {
    const { api } = setup();
    await expect(api.loadLesson('nope')).rejects.toBeInstanceOf(ContentNotFoundError);
    await expect(api.loadLesson('nope')).rejects.toThrow('No lesson "nope".');
    await expect(api.loadMock('nope')).rejects.toThrow('No mock "nope".');
    await expect(api.loadLesson('constructor')).rejects.toBeInstanceOf(ContentNotFoundError);
  });

  it('resolves {} for a lesson with no figures.tsx, and the figures for one that has them', async () => {
    const { api, calls } = setup();
    expect(await api.loadLessonFigures('l2')).toEqual({});
    expect(calls).toEqual([]);
    expect(await api.loadLessonFigures('l1')).toEqual({});
    expect(calls).toEqual(['figures:l1']);
    await expect(api.loadLessonFigures('nope')).rejects.toBeInstanceOf(ContentNotFoundError);
  });
});

describe('loadQuestionPool', () => {
  const ids = (questions: { id: string; lessonId: string }[]) => [...new Set(questions.map((q) => q.lessonId))];

  it('returns one lesson', async () => {
    const { api } = setup();
    const pool = await api.loadQuestionPool({ kind: 'lesson', id: 'l1' });
    expect(pool).toHaveLength(15);
    expect(ids(pool)).toEqual(['l1']);
  });

  it('returns the lessons of a unit', async () => {
    const { api } = setup();
    const pool = await api.loadQuestionPool({ kind: 'unit', id: 'u1' });
    expect(pool).toHaveLength(30);
    expect(ids(pool).sort()).toEqual(['l1', 'l2']);
  });

  it('returns the lessons of a course', async () => {
    const { api, calls } = setup();
    const pool = await api.loadQuestionPool({ kind: 'course', id: 'c2' });
    expect(pool).toHaveLength(30);
    expect(ids(pool).sort()).toEqual(['l3', 'l4']);
    expect(calls).toEqual(['pool:c2']);
  });

  it('returns every course for the all scope', async () => {
    const { api } = setup();
    const pool = await api.loadQuestionPool({ kind: 'all' });
    expect(pool).toHaveLength(60);
    expect(ids(pool).sort()).toEqual(['l1', 'l2', 'l3', 'l4']);
  });

  it('rejects an unknown scope target with ContentNotFoundError', async () => {
    const { api } = setup();
    await expect(api.loadQuestionPool({ kind: 'lesson', id: 'nope' })).rejects.toThrow('No lesson "nope".');
    await expect(api.loadQuestionPool({ kind: 'unit', id: 'nope' })).rejects.toThrow('No unit "nope".');
    await expect(api.loadQuestionPool({ kind: 'course', id: 'nope' })).rejects.toThrow('No course "nope".');
    await expect(api.loadQuestionPool({ kind: 'course', id: 'nope' })).rejects.toBeInstanceOf(ContentNotFoundError);
  });
});
