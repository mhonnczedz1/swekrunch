import { beforeEach, describe, expect, test } from 'vitest';
import { ev, resetFixtures, runView } from '../testing/fixtures';
import { mocksView } from './mocks';

beforeEach(resetFixtures);

const extras = (o: Record<string, unknown> = {}) => ({
  mode: 'practice',
  exercise: 'choice',
  hintLevel: 0,
  checked: null,
  spentMs: 1000,
  selfScore: null,
  current: 's1',
  phase: 'steps',
  ...o,
});
const step = (mockId: string, runId: string, stepId: string, o: Record<string, unknown> = {}, opts: Parameters<typeof ev>[2] = {}) =>
  ev('mock.step', { mockId, runId, step: stepId, answer: o.answer ?? null, ...extras(o) } as never, opts);
const done = (mockId: string, runId: string, selfScores: Record<string, number> = {}, opts: Parameters<typeof ev>[2] = {}) =>
  ev('mock.done', { mockId, runId, mode: 'practice', selfScores }, opts);

describe('mocksView', () => {
  test('no events', () => {
    expect(runView(mocksView, [])).toEqual({ runs: {}, resumable: {}, history: [] });
  });

  test('one run over three steps follows the last event', () => {
    const events = [
      step('m1', 'r1', 's1', { answer: 'a', current: 's1' }),
      step('m1', 'r1', 's2', { answer: 'b', current: 's2' }),
      step('m1', 'r1', 's3', { answer: 'c', current: 's3', phase: 'debrief' }),
      step('m1', 'r1', 's1', { answer: 'a2', current: 's1', phase: 'steps' }),
    ];
    const v = runView(mocksView, events);
    const run = v.runs.r1!;
    expect(run).toMatchObject({ mockId: 'm1', mode: 'practice', startedAt: events[0]!.at, lastAt: events[3]!.at, current: 's1', phase: 'steps', done: null });
    expect(Object.keys(run.steps)).toEqual(['s1', 's2', 's3']);
    expect(run.steps.s1!.answer).toBe('a2');
    expect(v.resumable).toEqual({ m1: 'r1' });
  });

  test('resumable names the unfinished run touched last', () => {
    const v = runView(mocksView, [step('m1', 'r1', 's1'), step('m1', 'r2', 's1'), step('m1', 'r1', 's2')]);
    expect(v.resumable).toEqual({ m1: 'r1' });
  });

  test('a lastAt tie goes to the larger runId', () => {
    const at = 1767268800000;
    const v = runView(mocksView, [step('m1', 'r2', 's1', {}, { at }), step('m1', 'r1', 's1', {}, { at })]);
    expect(v.resumable).toEqual({ m1: 'r2' });
  });

  test('mock.done moves the run to history and freezes it', () => {
    const events = [
      step('m1', 'r1', 's1', { spentMs: 500 }),
      done('m1', 'r1', { s1: 2 }),
      step('m1', 'r1', 's2', { answer: 'late', current: 's2' }), // another device, after the done
      done('m1', 'r1', { s1: 3 }),
    ];
    const v = runView(mocksView, events);
    expect(v.resumable).toEqual({});
    expect(v.runs.r1!.done).toEqual({ at: events[1]!.at, selfScores: { s1: 2 } });
    expect(v.runs.r1!.steps.s2).toBeUndefined();
    expect(v.runs.r1!.current).toBe('s1');
    expect(v.history).toHaveLength(1);
    expect(v.history[0]).toMatchObject({ runId: 'r1', finishedAt: events[1]!.at, averageScore: 2, totalSpentMs: 500 });
  });

  test('hint level and time never go down; the latest answer wins', () => {
    const v = runView(mocksView, [
      step('m1', 'r1', 's1', { hintLevel: 2, spentMs: 9000, answer: 'x', checked: 'wrong' }),
      step('m1', 'r1', 's1', { hintLevel: 1, spentMs: 4000, answer: 'y', checked: 'right', selfScore: 3 }),
    ]);
    expect(v.runs.r1!.steps.s1).toMatchObject({ hintLevel: 2, spentMs: 9000, answer: 'y', checked: 'right', selfScore: 3 });
  });

  test('bad extras are skipped', () => {
    const bad = [
      step('m1', 'r1', 's1', { hintLevel: 4 }),
      step('m1', 'r1', 's1', { mode: undefined }),
      step('m1', 'r1', 's1', { spentMs: -1 }),
      step('m1', 'r1', 's1', { spentMs: 1.5 }),
      step('m1', 'r1', 's1', { spentMs: 86_400_001 }),
    ];
    expect(runView(mocksView, bad)).toEqual({ runs: {}, resumable: {}, history: [] });
  });

  test('scores other than 1, 2, 3 are dropped', () => {
    const v = runView(mocksView, [step('m1', 'r1', 'a'), done('m1', 'r1', { a: 3, b: 7, c: 2.5, d: 0 })]);
    expect(v.runs.r1!.done!.selfScores).toEqual({ a: 3 });
    expect(v.history[0]!.averageScore).toBe(3);
  });

  test('averageScore is null with no scores and rounds to one decimal', () => {
    const v = runView(mocksView, [
      step('m1', 'r1', 'a'),
      done('m1', 'r1', {}),
      step('m1', 'r2', 'a'),
      done('m1', 'r2', { a: 1, b: 2, c: 2 }),
    ]);
    expect(v.runs.r1!.done!.selfScores).toEqual({});
    expect(v.history.find((h) => h.runId === 'r1')!.averageScore).toBeNull();
    expect(v.history.find((h) => h.runId === 'r2')!.averageScore).toBe(1.7);
  });

  test('history is newest first and totals the steps time', () => {
    const v = runView(mocksView, [
      step('m1', 'r1', 'a', { spentMs: 1000 }),
      step('m1', 'r1', 'b', { spentMs: 2500 }),
      done('m1', 'r1'),
      step('m2', 'r2', 'a'),
      done('m2', 'r2'),
    ]);
    expect(v.history.map((h) => h.runId)).toEqual(['r2', 'r1']);
    expect(v.history[1]!.totalSpentMs).toBe(3500);
    expect(v.history[1]).toMatchObject({ mockId: 'm1', mode: 'practice' });
  });

  test('mode and startedAt come from the first event', () => {
    const events = [step('m1', 'r1', 'a', { mode: 'mock' }), step('m1', 'r1', 'b', { mode: 'practice' })];
    const v = runView(mocksView, events);
    expect(v.runs.r1).toMatchObject({ mode: 'mock', startedAt: events[0]!.at });
  });
});
