// @vitest-environment node
import { beforeEach, describe, expect, test } from 'vitest';
import type { ViewEvent } from '../events';
import { FIXTURE_CATALOG, ev, resetFixtures, runView } from '../testing/fixtures';
import { VIEWS } from './index';
import { lessonRunsView } from './lesson-runs';

beforeEach(resetFixtures);

type CheckOpts = {
  correct: boolean;
  again?: boolean;
  attempt?: number;
  hintsUsed?: 0 | 1 | 2;
  revealed?: boolean;
  response?: string | boolean | Record<string, string>;
};

const check = (lesson: string, checkId: string, o: CheckOpts, opts: Parameters<typeof ev>[2] = {}) =>
  ev(
    'lesson.check',
    {
      lesson,
      checkId,
      correct: o.correct,
      attempt: o.attempt ?? 1,
      again: o.again ?? false,
      ...(o.hintsUsed === undefined ? {} : { hintsUsed: o.hintsUsed }),
      ...(o.revealed === undefined ? {} : { revealed: o.revealed }),
      ...(o.response === undefined ? {} : { response: o.response }),
    },
    opts,
  );

const puzzle = (
  lesson: string,
  puzzleId: string,
  o: { correct: boolean; attempt: number; hintsUsed: 0 | 1 | 2; revealed?: boolean },
) => ev('lesson.puzzle', { lesson, puzzleId, correct: o.correct, attempt: o.attempt, hintsUsed: o.hintsUsed, revealed: o.revealed ?? false });

const probe = (lesson: string, probeId: string, rating: 'missed' | 'partly' | 'nailed') =>
  ev('lesson.probe', { lesson, probeId, rating });

const done = (lesson: string) => ev('lesson.done', { lesson });

describe('lessonRunsView', () => {
  test('no events: runs is empty', () => {
    expect(runView(lessonRunsView, [])).toEqual({ runs: {} });
  });

  test('is registered in VIEWS', () => {
    expect(VIEWS).toContain(lessonRunsView);
    expect(lessonRunsView.name).toBe('lessonRuns');
  });

  test('only the first check counts: wrong at t1 then right at t2 stays wrong', () => {
    const v = runView(lessonRunsView, [
      check('hm-1', 'c1', { correct: false }),
      check('hm-1', 'c1', { correct: true }),
    ]);
    expect(v.runs['hm-1']?.checks['c1']?.correct).toBe(false);
  });

  test('a second tab answering the same check later does not replace the first answer', () => {
    // Review Focus 2: the first answer wins in lessonRuns.
    const first = check('hm-1', 'c1', { correct: false, response: 'a' }, { device: 'dev-a' });
    const second = check('hm-1', 'c1', { correct: true, response: 'b' }, { device: 'dev-b' });
    const v = runView(lessonRunsView, [second, first]);
    expect(v.runs['hm-1']?.checks['c1']).toMatchObject({ correct: false, response: 'a' });
  });

  test('a double press that wrote two identical checks yields one result', () => {
    const v = runView(lessonRunsView, [
      check('hm-1', 'c1', { correct: true, response: 'b' }),
      check('hm-1', 'c1', { correct: true, response: 'b' }),
    ]);
    expect(Object.keys(v.runs['hm-1']!.checks)).toEqual(['c1']);
    expect(v.runs['hm-1']!.checks['c1']).toMatchObject({ correct: true, response: 'b' });
  });

  test('an again check lands in agains, not checks', () => {
    const v = runView(lessonRunsView, [
      check('hm-1', 'c1', { correct: false }),
      check('hm-1', 'c1', { correct: true, again: true, attempt: 2 }),
    ]);
    const run = v.runs['hm-1']!;
    expect(run.checks['c1']?.correct).toBe(false);
    expect(run.agains['c1']?.correct).toBe(true);
  });

  test('the first again check wins too', () => {
    const v = runView(lessonRunsView, [
      check('hm-1', 'c1', { correct: false, again: true, attempt: 2 }),
      check('hm-1', 'c1', { correct: true, again: true, attempt: 2 }),
    ]);
    expect(v.runs['hm-1']!.agains['c1']?.correct).toBe(false);
  });

  test('a check with no hintsUsed, revealed, or response gets the defaults', () => {
    const v = runView(lessonRunsView, [check('hm-1', 'c1', { correct: true })]);
    expect(v.runs['hm-1']!.checks['c1']).toEqual({ correct: true, response: null, hintsUsed: 0, revealed: false });
  });

  test('a check keeps its response and hintsUsed', () => {
    const v = runView(lessonRunsView, [check('hm-1', 'c1', { correct: true, response: 'b', hintsUsed: 2 })]);
    expect(v.runs['hm-1']!.checks['c1']).toEqual({ correct: true, response: 'b', hintsUsed: 2, revealed: false });
  });

  test('a revealed check and structured responses are kept', () => {
    const v = runView(lessonRunsView, [
      check('hm-1', 'c1', { correct: false, revealed: true, hintsUsed: 2 }),
      check('hm-1', 'c2', { correct: true, response: true }),
      check('hm-1', 'c3', { correct: false, response: { '0': '1', '1': '0' } }),
    ]);
    const { checks } = v.runs['hm-1']!;
    expect(checks['c1']).toEqual({ correct: false, response: null, hintsUsed: 2, revealed: true });
    expect(checks['c2']?.response).toBe(true);
    expect(checks['c3']?.response).toEqual({ '0': '1', '1': '0' });
  });

  test('puzzle: wrong, wrong, then a reveal is solved with 2 attempts', () => {
    const v = runView(lessonRunsView, [
      puzzle('hm-1', 'p1', { correct: false, attempt: 1, hintsUsed: 1 }),
      puzzle('hm-1', 'p1', { correct: false, attempt: 2, hintsUsed: 1 }),
      puzzle('hm-1', 'p1', { correct: false, attempt: 3, hintsUsed: 2, revealed: true }),
    ]);
    expect(v.runs['hm-1']!.puzzles['p1']).toEqual({ solved: true, attempts: 2, hintsUsed: 2, revealed: true });
  });

  test('puzzle: a right answer after a miss is solved, attempts counts every check', () => {
    const v = runView(lessonRunsView, [
      puzzle('hm-1', 'p1', { correct: false, attempt: 1, hintsUsed: 0 }),
      puzzle('hm-1', 'p1', { correct: true, attempt: 2, hintsUsed: 0 }),
    ]);
    expect(v.runs['hm-1']!.puzzles['p1']).toEqual({ solved: true, attempts: 2, hintsUsed: 0, revealed: false });
  });

  test('puzzle: only wrong attempts is unsolved, and hintsUsed is the maximum', () => {
    const v = runView(lessonRunsView, [
      puzzle('hm-1', 'p1', { correct: false, attempt: 1, hintsUsed: 2 }),
      puzzle('hm-1', 'p1', { correct: false, attempt: 2, hintsUsed: 1 }),
    ]);
    expect(v.runs['hm-1']!.puzzles['p1']).toEqual({ solved: false, attempts: 2, hintsUsed: 2, revealed: false });
  });

  test('puzzles are kept per puzzle ID', () => {
    const v = runView(lessonRunsView, [
      puzzle('hm-1', 'p1', { correct: true, attempt: 1, hintsUsed: 0 }),
      puzzle('hm-1', 'p2', { correct: false, attempt: 1, hintsUsed: 0 }),
    ]);
    expect(Object.keys(v.runs['hm-1']!.puzzles).sort()).toEqual(['p1', 'p2']);
    expect(v.runs['hm-1']!.puzzles['p1']!.solved).toBe(true);
    expect(v.runs['hm-1']!.puzzles['p2']!.solved).toBe(false);
  });

  test('probe: the latest rating wins', () => {
    const v = runView(lessonRunsView, [probe('hm-1', 'x', 'partly'), probe('hm-1', 'x', 'nailed')]);
    expect(v.runs['hm-1']!.probes['x']).toBe('nailed');
    const w = runView(lessonRunsView, [probe('hm-1', 'x', 'nailed'), probe('hm-1', 'x', 'missed')]);
    expect(w.runs['hm-1']!.probes['x']).toBe('missed');
  });

  test('a lesson with no events has no run, and runs are kept per lesson', () => {
    const v = runView(lessonRunsView, [check('hm-1', 'c1', { correct: true }), probe('hm-2', 'x', 'partly')]);
    expect(Object.keys(v.runs).sort()).toEqual(['hm-1', 'hm-2']);
    expect(v.runs['hm-1']!.probes).toEqual({});
    expect(v.runs['hm-2']!.checks).toEqual({});
  });

  test('lesson.step alone adds no run', () => {
    const v = runView(lessonRunsView, [ev('lesson.step', { lesson: 'hm-1', stepId: 's1', stepKind: 'hook' })]);
    expect(v.runs).toEqual({});
  });

  test('a lesson.done alone makes a done run with empty results', () => {
    const v = runView(lessonRunsView, [done('hm-1')]);
    expect(v.runs['hm-1']).toEqual({ done: true, checks: {}, agains: {}, puzzles: {}, probes: {} });
  });

  test('events after the first lesson.done are ignored, and done is true', () => {
    const v = runView(lessonRunsView, [
      check('hm-1', 'c1', { correct: false }),
      done('hm-1'),
      check('hm-1', 'c2', { correct: true }),
      check('hm-1', 'c1', { correct: true, again: true, attempt: 2 }),
      puzzle('hm-1', 'p1', { correct: true, attempt: 1, hintsUsed: 0 }),
      probe('hm-1', 'x', 'nailed'),
      done('hm-1'),
    ]);
    const run = v.runs['hm-1']!;
    expect(run.done).toBe(true);
    expect(Object.keys(run.checks)).toEqual(['c1']);
    expect(run.agains).toEqual({});
    expect(run.puzzles).toEqual({});
    expect(run.probes).toEqual({});
  });

  test('done is false until a lesson.done exists', () => {
    const v = runView(lessonRunsView, [check('hm-1', 'c1', { correct: true })]);
    expect(v.runs['hm-1']!.done).toBe(false);
  });

  test('another lesson finishing does not close this lesson', () => {
    const v = runView(lessonRunsView, [done('hm-2'), check('hm-1', 'c1', { correct: true })]);
    expect(v.runs['hm-1']!.checks['c1']).toBeDefined();
    expect(v.runs['hm-1']!.done).toBe(false);
  });

  test('events for a lesson not in the catalog add no key', () => {
    const v = runView(lessonRunsView, [
      check('gone', 'c1', { correct: true }),
      puzzle('gone', 'p1', { correct: true, attempt: 1, hintsUsed: 0 }),
      probe('gone', 'x', 'nailed'),
      done('gone'),
    ]);
    expect(v.runs).toEqual({});
  });

  test('events hidden by a reset add nothing', () => {
    const hidden = check('hm-1', 'c1', { correct: true }); // dev-a seq 1
    const reset = ev('reset', { cutoff: { 'dev-a': 1 } }); // dev-a seq 2
    const kept = check('hm-2', 'c1', { correct: true }); // dev-a seq 3
    const v = runView(lessonRunsView, [hidden, reset, kept]);
    expect(Object.keys(v.runs)).toEqual(['hm-2']);
  });

  test('does not call ctx.view and returns structured-cloneable data', () => {
    const events = [
      check('hm-1', 'c1', { correct: false, response: { '0': '1' } }),
      puzzle('hm-1', 'p1', { correct: true, attempt: 1, hintsUsed: 0 }),
      probe('hm-1', 'x', 'partly'),
      done('hm-1'),
    ] as ViewEvent[];
    const result = lessonRunsView.compute(events, {
      now: 1767355200000,
      today: '2026-01-02',
      catalog: FIXTURE_CATALOG,
      view() {
        throw new Error('lessonRuns must not call ctx.view');
      },
    });
    expect(structuredClone(result)).toEqual(result);
  });
});
