import { describe, expect, it } from 'vitest';
import type { MockExercise } from '@/content/schema';
import type { MockRun, MockStepRecord } from '@/store/views/mocks';
import { checkExercise, emptyAnswer, fillOf, revealAnswer } from '../exercises/logic';
import { FIXTURE_MOCK } from '../testing/fixture-mock';
import { applyAction, isLocked, restoreRun, startRun, type RunAction, type RunState } from './model';

const mock = FIXTURE_MOCK;
const IDS = mock.steps.map((s) => s.id);
const LAST = mock.steps.length - 1;
const at = (id: string) => IDS.indexOf(id);
const exerciseOf = (id: string): MockExercise => {
  const step = mock.steps.find((s) => s.id === id);
  if (!step) throw new Error(`no step ${id}`);
  return step.exercise;
};

const act = (state: RunState, ...actions: RunAction[]): RunState =>
  actions.reduce((s, a) => applyAction(mock, s, a), state);
const practice = () => startRun(mock, 'practice', 'run-1');
const mockMode = () => startRun(mock, 'mock', 'run-1');
const stepAt = (state: RunState, i: number) => {
  const s = state.steps[i];
  if (!s) throw new Error(`no step state ${i}`);
  return s;
};

// On step 0 ("needs": pick 3 of 8, min 3).
const PARTIAL = { options: ['a', 'b'] };
const COMPLETE = { options: ['a', 'b', 'c'] };

describe('startRun', () => {
  it('sits on step 0 in the steps phase, with one empty state per step', () => {
    const state = startRun(mock, 'practice', 'run-7');
    expect(state).toMatchObject({ mockId: mock.id, runId: 'run-7', mode: 'practice', index: 0, phase: 'steps' });
    expect(state.steps).toHaveLength(mock.steps.length);
    state.steps.forEach((s, i) => {
      const ex = mock.steps[i]!.exercise;
      expect(s).toEqual({ answer: emptyAnswer(ex), hintLevel: 0, checked: null, spentMs: 0, selfScore: null });
      expect(fillOf(ex, s.answer)).toBe('empty');
    });
  });

  it('keeps the mode it was given', () => {
    expect(startRun(mock, 'mock', 'r').mode).toBe('mock');
  });
});

describe('applyAction: answer', () => {
  it('stores the answer on the current step only', () => {
    const next = act(practice(), { type: 'answer', value: PARTIAL });
    expect(stepAt(next, 0).answer).toEqual(PARTIAL);
    expect(stepAt(next, 1).answer).toEqual(emptyAnswer(mock.steps[1]!.exercise));
  });

  it('does not change the state it was given', () => {
    const before = practice();
    const snapshot = structuredClone(before);
    act(before, { type: 'answer', value: PARTIAL }, { type: 'tick', ms: 500 }, { type: 'next' });
    expect(before).toEqual(snapshot);
  });

  it('works in Mock mode', () => {
    const next = act(mockMode(), { type: 'answer', value: COMPLETE });
    expect(stepAt(next, 0).answer).toEqual(COMPLETE);
  });

  it('is ignored once the step is checked', () => {
    const checked = act(practice(), { type: 'answer', value: COMPLETE }, { type: 'check' });
    expect(applyAction(mock, checked, { type: 'answer', value: PARTIAL })).toBe(checked);
  });

  it('is ignored once the answer is shown (hint level 3)', () => {
    const shown = act(practice(), { type: 'hint', level: 1 }, { type: 'hint', level: 2 }, { type: 'hint', level: 3 });
    expect(applyAction(mock, shown, { type: 'answer', value: PARTIAL })).toBe(shown);
  });

  it('is ignored in the debrief', () => {
    const debrief = act(practice(), { type: 'finish' });
    expect(applyAction(mock, debrief, { type: 'answer', value: PARTIAL })).toBe(debrief);
  });

  it('is still accepted after a hint at level 1 or 2', () => {
    const hinted = act(practice(), { type: 'hint', level: 1 }, { type: 'hint', level: 2 });
    expect(stepAt(act(hinted, { type: 'answer', value: PARTIAL }), 0).answer).toEqual(PARTIAL);
  });
});

describe('applyAction: check', () => {
  it('returns the same object in Mock mode', () => {
    const state = act(mockMode(), { type: 'answer', value: COMPLETE });
    expect(applyAction(mock, state, { type: 'check' })).toBe(state);
  });

  it('does nothing on an empty answer', () => {
    const state = practice();
    expect(applyAction(mock, state, { type: 'check' })).toBe(state);
  });

  it('does nothing on a partial answer', () => {
    const state = act(practice(), { type: 'answer', value: PARTIAL });
    expect(applyAction(mock, state, { type: 'check' })).toBe(state);
  });

  it('on a complete answer, sets checked to the verdict and locks the step', () => {
    const state = act(practice(), { type: 'answer', value: COMPLETE });
    const checked = applyAction(mock, state, { type: 'check' });
    expect(checked).not.toBe(state);
    expect(stepAt(checked, 0).checked).toBe(checkExercise(exerciseOf('needs'), COMPLETE).verdict);
    expect(stepAt(checked, 0).checked).toBe('right');
    expect(isLocked(checked, 0)).toBe(true);
  });

  it('records a wrong verdict too', () => {
    const wrong = { options: ['d', 'e', 'f'] };
    const checked = act(practice(), { type: 'answer', value: wrong }, { type: 'check' });
    expect(stepAt(checked, 0).checked).toBe('wrong');
  });

  it('a later answer changes nothing', () => {
    const checked = act(practice(), { type: 'answer', value: COMPLETE }, { type: 'check' });
    const after = applyAction(mock, checked, { type: 'answer', value: { options: ['d'] } });
    expect(after).toBe(checked);
    expect(stepAt(after, 0).answer).toEqual(COMPLETE);
  });

  it('a second check on the same step does nothing', () => {
    const checked = act(practice(), { type: 'answer', value: COMPLETE }, { type: 'check' });
    expect(applyAction(mock, checked, { type: 'check' })).toBe(checked);
  });

  it('only touches the current step', () => {
    const checked = act(practice(), { type: 'answer', value: COMPLETE }, { type: 'check' });
    for (let i = 1; i <= LAST; i++) expect(stepAt(checked, i).checked).toBeNull();
  });

  it('a step that was left locked stays locked when returned to', () => {
    const state = act(practice(), { type: 'answer', value: COMPLETE }, { type: 'check' }, { type: 'next' }, { type: 'back' });
    expect(isLocked(state, 0)).toBe(true);
  });
});

describe('applyAction: hint', () => {
  it('returns the same object in Mock mode', () => {
    const state = mockMode();
    expect(applyAction(mock, state, { type: 'hint', level: 1 })).toBe(state);
  });

  it('goes 1, 2, 3 in order', () => {
    const one = applyAction(mock, practice(), { type: 'hint', level: 1 });
    expect(stepAt(one, 0).hintLevel).toBe(1);
    const two = applyAction(mock, one, { type: 'hint', level: 2 });
    expect(stepAt(two, 0).hintLevel).toBe(2);
    const three = applyAction(mock, two, { type: 'hint', level: 3 });
    expect(stepAt(three, 0).hintLevel).toBe(3);
  });

  it('refuses to skip a level', () => {
    const start = practice();
    expect(applyAction(mock, start, { type: 'hint', level: 2 })).toBe(start);
    expect(applyAction(mock, start, { type: 'hint', level: 3 })).toBe(start);
    const one = applyAction(mock, start, { type: 'hint', level: 1 });
    expect(applyAction(mock, one, { type: 'hint', level: 3 })).toBe(one);
  });

  it('never goes down or repeats a level', () => {
    const two = act(practice(), { type: 'hint', level: 1 }, { type: 'hint', level: 2 });
    expect(applyAction(mock, two, { type: 'hint', level: 1 })).toBe(two);
    expect(applyAction(mock, two, { type: 'hint', level: 2 })).toBe(two);
  });

  it('works on an empty answer and leaves the answer alone at levels 1 and 2', () => {
    const state = act(practice(), { type: 'answer', value: PARTIAL }, { type: 'hint', level: 1 }, { type: 'hint', level: 2 });
    expect(stepAt(state, 0).answer).toEqual(PARTIAL);
    expect(isLocked(state, 0)).toBe(false);
  });

  it('level 3 fills in the reveal and locks the step', () => {
    const shown = act(
      practice(),
      { type: 'answer', value: { options: ['d'] } },
      { type: 'hint', level: 1 },
      { type: 'hint', level: 2 },
      { type: 'hint', level: 3 },
    );
    expect(stepAt(shown, 0).answer).toEqual(revealAnswer(exerciseOf('needs')));
    expect(isLocked(shown, 0)).toBe(true);
    expect(applyAction(mock, shown, { type: 'check' })).toBe(shown);
    expect(applyAction(mock, shown, { type: 'answer', value: PARTIAL })).toBe(shown);
  });

  it('nothing more can be asked once the answer is shown', () => {
    const shown = act(practice(), { type: 'hint', level: 1 }, { type: 'hint', level: 2 }, { type: 'hint', level: 3 });
    for (const level of [1, 2, 3] as const) expect(applyAction(mock, shown, { type: 'hint', level })).toBe(shown);
  });

  it('is tracked per step', () => {
    const state = act(practice(), { type: 'hint', level: 1 }, { type: 'next' });
    expect(stepAt(state, 0).hintLevel).toBe(1);
    expect(stepAt(state, 1).hintLevel).toBe(0);
    expect(stepAt(applyAction(mock, state, { type: 'hint', level: 1 }), 1).hintLevel).toBe(1);
  });

  it('does nothing in the debrief', () => {
    const debrief = act(practice(), { type: 'finish' });
    expect(applyAction(mock, debrief, { type: 'hint', level: 1 })).toBe(debrief);
  });
});

describe('applyAction: moving between steps', () => {
  it('next and back move one step, and a double tap moves two', () => {
    const one = act(practice(), { type: 'next' });
    expect(one.index).toBe(1);
    expect(act(one, { type: 'next' }).index).toBe(2);
    expect(act(one, { type: 'back' }).index).toBe(0);
  });

  it('next on the last step and back on the first return the same object', () => {
    const first = practice();
    expect(applyAction(mock, first, { type: 'back' })).toBe(first);
    const last = act(first, { type: 'goto', index: LAST });
    expect(last.index).toBe(LAST);
    expect(applyAction(mock, last, { type: 'next' })).toBe(last);
  });

  it('goto jumps to any step, and clamps to the steps', () => {
    expect(act(practice(), { type: 'goto', index: 4 }).index).toBe(4);
    expect(act(practice(), { type: 'goto', index: 99 }).index).toBe(LAST);
    expect(act(practice(), { type: 'goto', index: 3 }, { type: 'goto', index: -5 }).index).toBe(0);
  });

  it('goto the step already shown returns the same object', () => {
    const state = act(practice(), { type: 'goto', index: 2 });
    expect(applyAction(mock, state, { type: 'goto', index: 2 })).toBe(state);
  });

  it('keeps answers and time on the steps it leaves', () => {
    const state = act(practice(), { type: 'answer', value: PARTIAL }, { type: 'tick', ms: 800 }, { type: 'next' }, { type: 'back' });
    expect(stepAt(state, 0).answer).toEqual(PARTIAL);
    expect(stepAt(state, 0).spentMs).toBe(800);
  });

  it('nothing is locked: any step can be opened, in both modes', () => {
    expect(act(mockMode(), { type: 'goto', index: LAST }).index).toBe(LAST);
    expect(act(practice(), { type: 'goto', index: LAST }).index).toBe(LAST);
  });

  it('goto, next, and back do nothing in the debrief', () => {
    const debrief = act(practice(), { type: 'goto', index: 3 }, { type: 'finish' });
    expect(applyAction(mock, debrief, { type: 'goto', index: 1 })).toBe(debrief);
    expect(applyAction(mock, debrief, { type: 'next' })).toBe(debrief);
    expect(applyAction(mock, debrief, { type: 'back' })).toBe(debrief);
  });
});

describe('applyAction: finish, reopen, and score', () => {
  it('finish moves to the debrief and keeps the answers', () => {
    const debrief = act(practice(), { type: 'answer', value: PARTIAL }, { type: 'finish' });
    expect(debrief.phase).toBe('debrief');
    expect(stepAt(debrief, 0).answer).toEqual(PARTIAL);
  });

  it('finish can happen from any step, even with steps untouched', () => {
    expect(act(startRun(mock, 'mock', 'r'), { type: 'finish' }).phase).toBe('debrief');
    expect(act(practice(), { type: 'goto', index: 5 }, { type: 'finish' }).phase).toBe('debrief');
  });

  it('finish in the debrief returns the same object', () => {
    const debrief = act(practice(), { type: 'finish' });
    expect(applyAction(mock, debrief, { type: 'finish' })).toBe(debrief);
  });

  it('reopen leaves the debrief for that step', () => {
    const debrief = act(practice(), { type: 'finish' });
    const reopened = applyAction(mock, debrief, { type: 'reopen', index: 3 });
    expect(reopened).toMatchObject({ phase: 'steps', index: 3 });
  });

  it('reopen outside the debrief does nothing', () => {
    const state = practice();
    expect(applyAction(mock, state, { type: 'reopen', index: 3 })).toBe(state);
  });

  it('a reopened step takes answers again, unless it was checked', () => {
    const reopened = act(mockMode(), { type: 'finish' }, { type: 'reopen', index: 0 });
    expect(stepAt(act(reopened, { type: 'answer', value: PARTIAL }), 0).answer).toEqual(PARTIAL);
    const checked = act(practice(), { type: 'answer', value: COMPLETE }, { type: 'check' }, { type: 'finish' }, { type: 'reopen', index: 0 });
    expect(isLocked(checked, 0)).toBe(true);
  });

  it('score sets the self score in the debrief, on that step only', () => {
    const scored = act(practice(), { type: 'finish' }, { type: 'score', index: 2, score: 3 });
    expect(stepAt(scored, 2).selfScore).toBe(3);
    for (const i of [0, 1, 3, 4, 5, 6]) expect(stepAt(scored, i).selfScore).toBeNull();
    expect(act(scored, { type: 'score', index: 2, score: 1 }).steps[2]!.selfScore).toBe(1);
  });

  it('score works in Mock mode and Practice alike', () => {
    expect(stepAt(act(mockMode(), { type: 'finish' }, { type: 'score', index: 0, score: 2 }), 0).selfScore).toBe(2);
  });

  it('score in the steps phase returns the same object', () => {
    const state = practice();
    expect(applyAction(mock, state, { type: 'score', index: 0, score: 2 })).toBe(state);
  });
});

describe('applyAction: tick', () => {
  it('adds to the current step only', () => {
    const state = act(practice(), { type: 'tick', ms: 1500 }, { type: 'tick', ms: 500 }, { type: 'next' }, { type: 'tick', ms: 100 });
    expect(stepAt(state, 0).spentMs).toBe(2000);
    expect(stepAt(state, 1).spentMs).toBe(100);
    expect(stepAt(state, 2).spentMs).toBe(0);
  });

  it('ignores ms of zero or less', () => {
    const state = practice();
    expect(applyAction(mock, state, { type: 'tick', ms: 0 })).toBe(state);
    expect(applyAction(mock, state, { type: 'tick', ms: -250 })).toBe(state);
  });

  it('does nothing in the debrief', () => {
    const debrief = act(practice(), { type: 'tick', ms: 1000 }, { type: 'finish' });
    expect(applyAction(mock, debrief, { type: 'tick', ms: 1000 })).toBe(debrief);
  });

  it('counts in both modes', () => {
    expect(stepAt(act(mockMode(), { type: 'tick', ms: 4000 }), 0).spentMs).toBe(4000);
  });
});

describe('isLocked', () => {
  it('is false for a fresh step and after hint levels 1 and 2', () => {
    expect(isLocked(practice(), 0)).toBe(false);
    expect(isLocked(act(practice(), { type: 'hint', level: 1 }, { type: 'hint', level: 2 }), 0)).toBe(false);
  });

  it('is true once checked or once the answer is shown', () => {
    expect(isLocked(act(practice(), { type: 'answer', value: COMPLETE }, { type: 'check' }), 0)).toBe(true);
    expect(isLocked(act(practice(), { type: 'hint', level: 1 }, { type: 'hint', level: 2 }, { type: 'hint', level: 3 }), 0)).toBe(true);
  });

  it('is true for every step in the debrief, in both modes', () => {
    for (const state of [act(practice(), { type: 'finish' }), act(mockMode(), { type: 'finish' })]) {
      for (let i = 0; i <= LAST; i++) expect(isLocked(state, i)).toBe(true);
    }
  });

  it('is judged per step', () => {
    const state = act(practice(), { type: 'answer', value: COMPLETE }, { type: 'check' });
    expect(isLocked(state, 0)).toBe(true);
    expect(isLocked(state, 1)).toBe(false);
  });
});

// ---------------------------------------------------------------------------------------------
// restoreRun, including Review focus 1: content changed under a saved run.

const record = (id: string, over: Partial<MockStepRecord> = {}): MockStepRecord => {
  const ex = exerciseOf(id);
  return { answer: revealAnswer(ex), exercise: ex.type, hintLevel: 0, checked: null, spentMs: 0, selfScore: null, at: 1, ...over };
};
const savedRun = (steps: Record<string, MockStepRecord>, over: Partial<MockRun> = {}): MockRun => ({
  runId: 'run-9',
  mockId: mock.id,
  mode: 'practice',
  startedAt: 1,
  lastAt: 2,
  current: IDS[0]!,
  phase: 'steps',
  steps,
  done: null,
  ...over,
});
const fullRecords = (): Record<string, MockStepRecord> => Object.fromEntries(IDS.map((id) => [id, record(id)]));
const emptyStepState = (i: number) => startRun(mock, 'practice', 'x').steps[i]!;

describe('restoreRun', () => {
  it('restores answers, hints, checks, time, and scores, and lands on the current step', () => {
    const run = savedRun(
      {
        needs: record('needs', { answer: COMPLETE, checked: 'right', hintLevel: 1, spentMs: 61_000, selfScore: 2 }),
        qualities: record('qualities', { answer: { options: ['a'], values: { a: 120 } } }),
      },
      { current: 'qualities', runId: 'run-9' },
    );
    const state = restoreRun(mock, run);
    expect(state).toMatchObject({ mockId: mock.id, runId: 'run-9', mode: 'practice', index: 1, phase: 'steps' });
    expect(state.steps).toHaveLength(mock.steps.length);
    expect(stepAt(state, 0)).toEqual({ answer: COMPLETE, hintLevel: 1, checked: 'right', spentMs: 61_000, selfScore: 2 });
    expect(stepAt(state, 1).answer).toEqual({ options: ['a'], values: { a: 120 } });
  });

  it('the run\'s own mode and phase win', () => {
    const state = restoreRun(mock, savedRun(fullRecords(), { mode: 'mock', phase: 'debrief', current: 'nouns' }));
    expect(state).toMatchObject({ mode: 'mock', phase: 'debrief', index: at('nouns') });
    expect(isLocked(state, 0)).toBe(true);
  });

  it('steps the run never saw start empty', () => {
    const state = restoreRun(mock, savedRun({ needs: record('needs') }, { current: 'needs' }));
    expect(state.steps).toHaveLength(mock.steps.length);
    for (let i = 1; i <= LAST; i++) expect(stepAt(state, i)).toEqual(emptyStepState(i));
    expect(state.index).toBe(0);
  });

  it('a run with no saved steps opens on step 0', () => {
    const state = restoreRun(mock, savedRun({}, { current: IDS[0]! }));
    expect(state.index).toBe(0);
    state.steps.forEach((s, i) => expect(s).toEqual(emptyStepState(i)));
  });

  it('keeps a shown answer locked after a restore', () => {
    const state = restoreRun(mock, savedRun({ needs: record('needs', { hintLevel: 3 }) }, { current: 'needs' }));
    expect(stepAt(state, 0).hintLevel).toBe(3);
    expect(isLocked(state, 0)).toBe(true);
  });

  it('does not change the saved run', () => {
    const run = savedRun({ nouns: record('nouns', { answer: { options: ['a', 'zzz'] } }) }, { current: 'nouns' });
    const snapshot = structuredClone(run);
    restoreRun(mock, run);
    expect(run).toEqual(snapshot);
  });

  describe('Review focus 1: content changed under a saved run', () => {
    it('ignores a record for a step the content no longer has', () => {
      const run = savedRun({ ...fullRecords(), 'gone-step': { ...record('needs'), exercise: 'pick' } }, { current: 'needs' });
      const state = restoreRun(mock, run);
      expect(state.steps).toHaveLength(mock.steps.length);
      expect(state.index).toBe(0);
      expect(JSON.stringify(state)).not.toContain('gone-step');
    });

    it('empties an answer whose saved exercise type no longer matches the step', () => {
      // "shape" is a choice today; this record was saved when it was a pick.
      const run = savedRun(
        { shape: record('shape', { answer: { options: ['a'] }, exercise: 'pick', hintLevel: 2, spentMs: 9000, checked: 'wrong', selfScore: 1 }) },
        { current: 'shape' },
      );
      const state = restoreRun(mock, run);
      expect(stepAt(state, at('shape'))).toEqual(emptyStepState(at('shape')));
      expect(stepAt(state, at('shape')).answer).toEqual({ option: null });
    });

    it('drops an unknown option ID and keeps the known ones', () => {
      const run = savedRun({ nouns: record('nouns', { answer: { options: ['a', 'zzz', 'b'] } }) }, { current: 'nouns' });
      const state = restoreRun(mock, run);
      expect(stepAt(state, at('nouns')).answer).toEqual({ options: ['a', 'b'] });
    });

    it('drops an unknown option on a choice and a deep dive', () => {
      const run = savedRun(
        {
          shape: record('shape', { answer: { option: 'removed-option' } }),
          dives: record('dives', { answer: { picks: { 'busy-list': 'a', 'last-copy': 'removed-option', 'new-item': 'a' } } }),
        },
        { current: 'shape' },
      );
      const state = restoreRun(mock, run);
      expect(stepAt(state, at('shape')).answer).toEqual({ option: null });
      expect(stepAt(state, at('dives')).answer).toEqual({ picks: { 'busy-list': 'a', 'last-copy': null } });
    });

    it('when current is a removed step, opens on the first empty step', () => {
      const run = savedRun(
        {
          needs: record('needs'),
          // qualities is missing, so it is the first empty step.
          nouns: record('nouns'),
          'gone-step': { ...record('needs') },
        },
        { current: 'gone-step' },
      );
      expect(restoreRun(mock, run).index).toBe(at('qualities'));
    });

    it('treats a step whose saved answer is dropped as empty when picking the first empty step', () => {
      const run = savedRun(
        { ...fullRecords(), needs: record('needs', { answer: { options: ['zzz'] } }), shape: record('shape', { exercise: 'pick' }) },
        { current: 'gone-step' },
      );
      expect(restoreRun(mock, run).index).toBe(0);
      const run2 = savedRun(
        { ...fullRecords(), shape: record('shape', { exercise: 'pick' }) },
        { current: 'gone-step' },
      );
      expect(restoreRun(mock, run2).index).toBe(at('shape'));
    });

    it('when current is removed and no step is empty, opens on the last step', () => {
      const state = restoreRun(mock, savedRun(fullRecords(), { current: 'gone-step' }));
      expect(state.index).toBe(LAST);
    });

    it('when current still exists, it wins over empty steps', () => {
      const run = savedRun({ nouns: record('nouns') }, { current: 'nouns' });
      expect(restoreRun(mock, run).index).toBe(at('nouns'));
    });

    it('a step added since the run was saved starts empty', () => {
      const partial = Object.fromEntries(IDS.filter((id) => id !== 'math-no').map((id) => [id, record(id)]));
      const state = restoreRun(mock, savedRun(partial, { current: 'gone-step' }));
      expect(stepAt(state, at('math-no'))).toEqual(emptyStepState(at('math-no')));
      expect(state.index).toBe(at('math-no'));
    });

    it('never throws on garbage answers, for any step', () => {
      for (const garbage of [null, undefined, 42, 'text', [], [1, 2], { nope: true }, { options: 'a' }, { options: [1, null] }, { picks: [] }]) {
        const records = Object.fromEntries(IDS.map((id) => [id, record(id, { answer: garbage })]));
        const run = savedRun(records, { current: 'gone-step' });
        const state = restoreRun(mock, run);
        expect(state.steps).toHaveLength(mock.steps.length);
        state.steps.forEach((s, i) => expect(fillOf(mock.steps[i]!.exercise, s.answer), `${String(garbage)} on step ${i}`).toBe('empty'));
        expect(state.index).toBe(0);
      }
    });

    it('the restored state can be played on', () => {
      const run = savedRun({ nouns: record('nouns', { answer: { options: ['a', 'zzz'] } }) }, { current: 'gone-step' });
      const state = act(restoreRun(mock, run), { type: 'next' }, { type: 'hint', level: 1 });
      expect(state.index).toBe(1);
    });
  });
});
