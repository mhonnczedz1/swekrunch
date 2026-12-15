import { describe, expect, it } from 'vitest';
import { checkExercise, revealAnswer } from '../exercises/logic';
import { FIXTURE_MOCK } from '../testing/fixture-mock';
import { applyAction, startRun, type RunAction, type RunState } from './model';
import { summarizeRun } from './summary';

const mock = FIXTURE_MOCK;
const LAST = mock.steps.length - 1;
const act = (state: RunState, ...actions: RunAction[]): RunState =>
  actions.reduce((s, a) => applyAction(mock, s, a), state);

/** Opens step `i`, enters `value`, and presses Check (Practice only). */
const answerAndCheck = (i: number, value: unknown): RunAction[] => [
  { type: 'goto', index: i },
  { type: 'answer', value },
  { type: 'check' },
];
const rightAnswer = (i: number) => revealAnswer(mock.steps[i]!.exercise);

/**
 * Step 0 revealed, step 1 skipped, step 2 wrong, the rest right. Time: 30 s, 0, 90.5 s, 1 s on step 4.
 */
const mixedRun = (): RunState => {
  const actions: RunAction[] = [
    { type: 'goto', index: 0 },
    { type: 'hint', level: 1 },
    { type: 'hint', level: 2 },
    { type: 'hint', level: 3 },
    { type: 'tick', ms: 30_000 },
    ...answerAndCheck(2, { worthIt: false, value: null }), // step 2 wants "yes" and 2000
    { type: 'tick', ms: 90_500 },
    ...answerAndCheck(3, rightAnswer(3)),
    ...answerAndCheck(4, rightAnswer(4)),
    { type: 'tick', ms: 1000 },
    ...answerAndCheck(5, rightAnswer(5)),
    ...answerAndCheck(6, rightAnswer(6)),
  ];
  return act(startRun(mock, 'practice', 'run-1'), ...actions);
};

describe('summarizeRun', () => {
  it('has one summary per step, in step order, with its id, title, and budget', () => {
    const summary = summarizeRun(mock, mixedRun());
    expect(summary.steps).toHaveLength(mock.steps.length);
    summary.steps.forEach((s, i) => {
      expect(s.index).toBe(i);
      expect(s.stepId).toBe(mock.steps[i]!.id);
      expect(s.title).toBe(mock.steps[i]!.title);
      expect(s.budgetMs).toBe(mock.steps[i]!.minutes * 60_000);
    });
  });

  it('gives revealed, skipped, wrong, and right outcomes', () => {
    const outcomes = summarizeRun(mock, mixedRun()).steps.map((s) => s.outcome);
    expect(outcomes).toEqual(['revealed', 'skipped', 'wrong', 'right', 'right', 'right', 'right']);
  });

  it('lists the 3 misses in step order', () => {
    const summary = summarizeRun(mock, mixedRun());
    expect(summary.misses.map((s) => s.stepId)).toEqual(['needs', 'qualities', 'math-yes']);
    expect(summary.misses.map((s) => s.index)).toEqual([0, 1, 2]);
    expect(summary.misses.map((s) => s.outcome)).toEqual(['revealed', 'skipped', 'wrong']);
  });

  it('totals the time spent and the budget', () => {
    const summary = summarizeRun(mock, mixedRun());
    expect(summary.steps.map((s) => s.spentMs)).toEqual([30_000, 0, 90_500, 0, 1000, 0, 0]);
    expect(summary.totalSpentMs).toBe(121_500);
    expect(summary.totalBudgetMs).toBe((5 + 5 + 4 + 3 + 4 + 12 + 12) * 60_000);
    expect(summary.totalBudgetMs).toBe(mock.minutes * 60_000);
  });

  it('allScored is false until every step has a self score', () => {
    const debrief = act(mixedRun(), { type: 'finish' });
    expect(summarizeRun(mock, mixedRun()).allScored).toBe(false);
    expect(summarizeRun(mock, debrief).allScored).toBe(false);
    const nearly = debrief.steps.slice(0, LAST).reduce((s, _, i) => act(s, { type: 'score', index: i, score: 2 }), debrief);
    expect(summarizeRun(mock, nearly).allScored).toBe(false);
    const all = act(nearly, { type: 'score', index: LAST, score: 3 });
    expect(summarizeRun(mock, all).allScored).toBe(true);
  });

  it('carries each step\'s self score', () => {
    const state = act(mixedRun(), { type: 'finish' }, { type: 'score', index: 1, score: 3 }, { type: 'score', index: 4, score: 1 });
    const scores = summarizeRun(mock, state).steps.map((s) => s.selfScore);
    expect(scores).toEqual([null, 3, null, null, 1, null, null]);
  });

  it('gives the exercise result for answered steps and null for skipped ones', () => {
    const summary = summarizeRun(mock, mixedRun());
    expect(summary.steps[1]!.result).toBeNull();
    expect(summary.steps[2]!.result).toEqual(checkExercise(mock.steps[2]!.exercise, { worthIt: false, value: null }));
    expect(summary.steps[2]!.result?.verdict).toBe('wrong');
    expect(summary.steps[5]!.result?.verdict).toBe('right');
    expect(summary.steps[5]!.result?.notes.length).toBeGreaterThan(0);
  });

  it('an untouched run is all skipped, all misses, no time', () => {
    const summary = summarizeRun(mock, startRun(mock, 'practice', 'r'));
    expect(summary.steps.every((s) => s.outcome === 'skipped' && s.result === null && s.spentMs === 0)).toBe(true);
    expect(summary.misses).toHaveLength(mock.steps.length);
    expect(summary.totalSpentMs).toBe(0);
    expect(summary.allScored).toBe(false);
  });

  it('judges Mock mode answers that were never checked', () => {
    // No Check in Mock mode: the verdict comes from the answers themselves.
    const state = act(
      startRun(mock, 'mock', 'm'),
      { type: 'answer', value: rightAnswer(0) },
      { type: 'goto', index: 2 },
      { type: 'answer', value: { worthIt: false, value: null } },
      { type: 'goto', index: 5 },
      { type: 'answer', value: { option: 'b' } },
      { type: 'finish' },
    );
    const outcomes = summarizeRun(mock, state).steps.map((s) => s.outcome);
    expect(outcomes).toEqual(['right', 'skipped', 'wrong', 'skipped', 'skipped', 'wrong', 'skipped']);
    expect(summarizeRun(mock, state).misses.map((s) => s.index)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('a partly right answer is a miss, and a partial answer counts as answered, not skipped', () => {
    const state = act(startRun(mock, 'mock', 'm'), { type: 'answer', value: { options: ['a', 'b'] } }, { type: 'finish' });
    const first = summarizeRun(mock, state).steps[0]!;
    expect(first.outcome).toBe('partly');
    expect(first.result?.verdict).toBe('partly');
    expect(summarizeRun(mock, state).misses.map((s) => s.index)).toContain(0);
  });

  it('works the same before and after the debrief starts', () => {
    const steps = mixedRun();
    expect(summarizeRun(mock, act(steps, { type: 'finish' })).steps.map((s) => s.outcome)).toEqual(
      summarizeRun(mock, steps).steps.map((s) => s.outcome),
    );
  });

  it('does not change the state', () => {
    const state = mixedRun();
    const snapshot = structuredClone(state);
    summarizeRun(mock, state);
    expect(state).toEqual(snapshot);
  });
});
