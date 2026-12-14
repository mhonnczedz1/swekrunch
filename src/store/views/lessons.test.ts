import { beforeEach, describe, expect, test } from 'vitest';
import { ev, resetFixtures, runView } from '../testing/fixtures';
import { lessonsView } from './lessons';

beforeEach(resetFixtures);

const step = (lesson: string, stepId: string, opts: Parameters<typeof ev>[2] = {}) =>
  ev('lesson.step', { lesson, stepId, stepKind: 'read' }, opts);
const done = (lesson: string, opts: Parameters<typeof ev>[2] = {}) => ev('lesson.done', { lesson }, opts);
const unitScope = { kind: 'unit', course: 'data-structures', unit: 'linked-lists' } as const;

describe('lessonsView', () => {
  test('no events', () => {
    const v = runView(lessonsView, []);
    expect(Object.keys(v.lessons)).toHaveLength(5);
    for (const l of Object.values(v.lessons)) expect(l.status).toBe('not-started');
    expect(v.units['data-structures/hash-maps']).toEqual({ built: 0, total: 3, next: 'hm-1' });
    expect(v.courses['data-structures']).toEqual({ built: 0, total: 5, next: 'hm-1' });
    expect(v.upNext).toEqual({ lesson: 'hm-1', reason: 'next' });
  });

  test('steps make a lesson in progress and resume on the last one', () => {
    const v = runView(lessonsView, [step('hm-1', 's1'), step('hm-1', 's2'), step('hm-1', 's1')]);
    expect(v.lessons['hm-1']).toMatchObject({ status: 'in-progress', lastStepId: 's1', stepsSeen: ['s1', 's2'] });
    expect(v.upNext).toEqual({ lesson: 'hm-1', reason: 'resume' });
  });

  test('lesson.done builds the lesson', () => {
    const events = [step('hm-1', 's1'), done('hm-1')];
    const v = runView(lessonsView, events);
    expect(v.lessons['hm-1']).toMatchObject({ status: 'built', builtBy: 'lesson', builtAt: events[1]!.at });
    expect(v.units['data-structures/hash-maps']).toEqual({ built: 1, total: 3, next: 'hm-2' });
    expect(v.courses['data-structures']?.built).toBe(1);
    expect(v.upNext).toEqual({ lesson: 'hm-2', reason: 'next' });
  });

  test('the most recently touched in-progress lesson is next', () => {
    const v = runView(lessonsView, [step('hm-3', 's1'), step('ll-1', 's1', { at: 1767268800000 + 60_000 * 10 })]);
    expect(v.upNext).toEqual({ lesson: 'll-1', reason: 'resume' });
    expect(v.units['data-structures/hash-maps']?.next).toBe('hm-3');
  });

  test('check, puzzle, probe and done touch a lesson without making it in progress', () => {
    const events = [
      ev('lesson.check', { lesson: 'hm-1', checkId: 'c', correct: true, attempt: 1, again: false }),
      ev('lesson.puzzle', { lesson: 'hm-2', puzzleId: 'p', correct: true, attempt: 1, hintsUsed: 0, revealed: false }),
      ev('lesson.probe', { lesson: 'hm-3', probeId: 'x', rating: 'nailed' }),
    ];
    const v = runView(lessonsView, events);
    expect(v.lessons['hm-1']).toMatchObject({ status: 'not-started', lastTouchedAt: events[0]!.at });
    expect(v.lessons['hm-2']?.lastTouchedAt).toBe(events[1]!.at);
    expect(v.lessons['hm-3']?.lastTouchedAt).toBe(events[2]!.at);
  });

  test('a passed unit diagnostic builds the unit', () => {
    const t1 = ev('lesson.done', { lesson: 'll-1' });
    const start = ev('quiz.start', { quizId: 'q1', mode: 'diagnostic', scope: unitScope, questionIds: ['a'] });
    const fin = ev('quiz.done', { quizId: 'q1', score: 9, passed: true });
    const v = runView(lessonsView, [t1, start, fin]);
    expect(v.lessons['ll-1']).toMatchObject({ builtBy: 'lesson', builtAt: t1.at });
    expect(v.lessons['ll-2']).toMatchObject({ status: 'built', builtBy: 'diagnostic', builtAt: fin.at });
    expect(v.units['data-structures/linked-lists']).toEqual({ built: 2, total: 2, next: null });
  });

  test('failed diagnostics, course scope and daily quizzes build nothing', () => {
    const q = (quizId: string, mode: 'daily' | 'test' | 'diagnostic', scope: object, passed: boolean) => [
      ev('quiz.start', { quizId, mode, scope, questionIds: ['a'] } as never),
      ev('quiz.done', { quizId, score: 9, passed }),
    ];
    const events = [
      ...q('q1', 'diagnostic', unitScope, false),
      ...q('q2', 'diagnostic', { kind: 'course', course: 'data-structures' }, true),
      ...q('q3', 'daily', unitScope, true),
    ];
    const v = runView(lessonsView, events);
    expect(Object.values(v.lessons).every((l) => l.status === 'not-started')).toBe(true);
  });

  test('lessons outside the catalog are ignored', () => {
    const v = runView(lessonsView, [done('gone'), step('gone', 's1')]);
    expect(v.lessons).not.toHaveProperty('gone');
    expect(v.courses['data-structures']?.built).toBe(0);
  });

  test('equal timestamps break by id', () => {
    const a = step('hm-1', 'sa', { at: 5000 });
    const b = step('hm-1', 'sb', { at: 5000 }); // later call, larger id
    expect(runView(lessonsView, [b, a]).lessons['hm-1']?.lastStepId).toBe('sb');
  });

  test('a reset undoes a build', () => {
    const d = done('hm-1', { seq: 1 });
    const r = ev('reset', { cutoff: { 'dev-a': 1 } });
    expect(runView(lessonsView, [d, r]).lessons['hm-1']?.status).toBe('not-started');
  });

  test('two devices each build a lesson', () => {
    const v = runView(lessonsView, [done('hm-1'), done('hm-2', { device: 'dev-b' })]);
    expect(v.lessons['hm-1']?.status).toBe('built');
    expect(v.lessons['hm-2']?.status).toBe('built');
    expect(v.courses['data-structures']?.built).toBe(2);
  });
});
