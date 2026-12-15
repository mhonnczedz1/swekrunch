import { beforeEach, describe, expect, it } from 'vitest';
import { checkPayload } from '@/store/events';
import { ev, resetFixtures, runView } from '@/store/testing/fixtures';
import { MockStepExtrasSchema, mocksView } from '@/store/views/mocks';
import { revealAnswer } from '../exercises/logic';
import { FIXTURE_MOCK } from '../testing/fixture-mock';
import { applyAction, restoreRun, savesFor, startRun, type RunAction, type RunState } from './model';
import { eventFor, mockDoneEvent, recordKey } from './save';

beforeEach(resetFixtures);

const mock = FIXTURE_MOCK;
const LAST = mock.steps.length - 1;
const act = (state: RunState, ...actions: RunAction[]): RunState =>
  actions.reduce((s, a) => applyAction(mock, s, a), state);
const practice = () => startRun(mock, 'practice', 'run-1');
const COMPLETE = { options: ['a', 'b', 'c'] };

/** Practice run that touched several steps: checked, hinted, timed, and moved on to step 4. */
const busyRun = (): RunState =>
  act(
    practice(),
    { type: 'answer', value: COMPLETE },
    { type: 'check' },
    { type: 'tick', ms: 4500 },
    { type: 'goto', index: 1 },
    { type: 'hint', level: 1 },
    { type: 'tick', ms: 2000 },
    { type: 'goto', index: 2 },
    { type: 'answer', value: { worthIt: true, value: 2000 } },
    { type: 'goto', index: 4 },
  );

/** Applies one action and reports which steps the rules say to save. */
const saved = (state: RunState, action: RunAction) => {
  const next = applyAction(mock, state, action);
  return { next, saves: savesFor(state, next, action) };
};

describe('savesFor', () => {
  const at2 = act(practice(), { type: 'goto', index: 2 });

  it('next saves the step that was left', () => {
    expect(saved(at2, { type: 'next' }).saves).toEqual([2]);
  });

  it('back saves the step that was left', () => {
    expect(saved(at2, { type: 'back' }).saves).toEqual([2]);
  });

  it('goto saves the step that was left', () => {
    expect(saved(at2, { type: 'goto', index: 5 }).saves).toEqual([2]);
  });

  it('finish saves the step that was left', () => {
    expect(saved(at2, { type: 'finish' }).saves).toEqual([2]);
  });

  it('reopen saves the step that was left', () => {
    const debrief = act(at2, { type: 'finish' });
    const { next, saves } = saved(debrief, { type: 'reopen', index: 0 });
    expect(next).toMatchObject({ phase: 'steps', index: 0 });
    expect(saves).toEqual([2]);
  });

  it('answer and tick save nothing', () => {
    expect(saved(at2, { type: 'answer', value: COMPLETE }).saves).toEqual([]);
    expect(saved(at2, { type: 'tick', ms: 1000 }).saves).toEqual([]);
  });

  it('check and hint save the step they change', () => {
    const answered = act(at2, { type: 'goto', index: 0 }, { type: 'answer', value: COMPLETE });
    expect(saved(answered, { type: 'check' }).saves).toEqual([0]);
    expect(saved(at2, { type: 'hint', level: 1 }).saves).toEqual([2]);
  });

  it('score saves the step it scores, not the one that was open', () => {
    const debrief = act(at2, { type: 'finish' });
    expect(saved(debrief, { type: 'score', index: 5, score: 2 }).saves).toEqual([5]);
  });

  it('saves nothing when the action changed nothing', () => {
    const first = practice();
    for (const action of [
      { type: 'back' },
      { type: 'check' },
      { type: 'hint', level: 3 },
      { type: 'tick', ms: 0 },
      { type: 'score', index: 0, score: 1 },
    ] satisfies RunAction[]) {
      const { next, saves } = saved(first, action);
      expect(next, action.type).toBe(first);
      expect(saves, action.type).toEqual([]);
    }
    const last = act(first, { type: 'goto', index: LAST });
    expect(saved(last, { type: 'next' }).saves).toEqual([]);
  });
});

describe('eventFor', () => {
  it('is a mock.step event with the ids, the step, and the answer', () => {
    const state = busyRun();
    const event = eventFor(mock, state, 0);
    expect(event.type).toBe('mock.step');
    expect(event.payload).toMatchObject({
      mockId: mock.id,
      runId: 'run-1',
      step: mock.steps[0]!.id,
      answer: COMPLETE,
    });
  });

  it('carries every MockStepExtras field, from that step and the run', () => {
    const state = busyRun();
    expect(eventFor(mock, state, 0).payload).toMatchObject({
      mode: 'practice',
      exercise: 'pick',
      hintLevel: 0,
      checked: 'right',
      spentMs: 4500,
      selfScore: null,
      current: mock.steps[4]!.id,
      phase: 'steps',
    });
    expect(eventFor(mock, state, 1).payload).toMatchObject({
      exercise: 'targets',
      hintLevel: 1,
      checked: null,
      spentMs: 2000,
      step: mock.steps[1]!.id,
    });
    expect(eventFor(mock, state, 5).payload).toMatchObject({ exercise: 'choice', step: mock.steps[5]!.id });
  });

  it('carries the exercise type of the step today, for every step', () => {
    mock.steps.forEach((step, i) => {
      expect((eventFor(mock, practice(), i).payload as unknown as { exercise: string }).exercise).toBe(step.exercise.type);
    });
  });

  it('current and phase follow the run, not the step being saved', () => {
    const debrief = act(busyRun(), { type: 'finish' }, { type: 'score', index: 3, score: 2 });
    const payload = eventFor(mock, debrief, 3).payload;
    expect(payload).toMatchObject({ phase: 'debrief', selfScore: 2, current: mock.steps[debrief.index]!.id, step: mock.steps[3]!.id });
  });

  it('carries the Mock mode as the run\'s mode', () => {
    const state = act(startRun(mock, 'mock', 'run-2'), { type: 'answer', value: COMPLETE });
    expect(eventFor(mock, state, 0).payload).toMatchObject({ mode: 'mock', runId: 'run-2', checked: null, hintLevel: 0 });
  });

  it('passes MockStepExtrasSchema and checkPayload for every step, in several states', () => {
    const states = [
      practice(),
      busyRun(),
      act(startRun(mock, 'mock', 'm'), { type: 'tick', ms: 90_000 }, { type: 'finish' }, { type: 'score', index: 0, score: 3 }),
      act(practice(), { type: 'hint', level: 1 }, { type: 'hint', level: 2 }, { type: 'hint', level: 3 }),
    ];
    for (const state of states) {
      mock.steps.forEach((_, i) => {
        const { type, payload } = eventFor(mock, state, i);
        expect(MockStepExtrasSchema.safeParse(payload).success, `extras, step ${i}`).toBe(true);
        expect(() => checkPayload(type, payload), `payload, step ${i}`).not.toThrow();
        expect(JSON.stringify(payload).length).toBeLessThan(16 * 1024);
      });
    }
  });

  it('keeps spentMs an integer', () => {
    const state = act(practice(), { type: 'tick', ms: 1234.6 });
    const { type, payload } = eventFor(mock, state, 0);
    expect(Number.isInteger((payload as unknown as { spentMs: number }).spentMs)).toBe(true);
    expect(() => checkPayload(type, payload)).not.toThrow();
  });

  it('is JSON that survives a round trip unchanged', () => {
    const { payload } = eventFor(mock, busyRun(), 2);
    expect(JSON.parse(JSON.stringify(payload))).toEqual(payload);
  });

  it('does not share objects with the state', () => {
    const state = busyRun();
    const { payload } = eventFor(mock, state, 0);
    (payload.answer as { options: string[] }).options.push('x');
    expect(state.steps[0]!.answer).toEqual(COMPLETE);
  });

  describe('through the store: eventFor, the mocks view, and restoreRun', () => {
    const roundTrip = (state: RunState): RunState => {
      const events = state.steps.map((_, i) => {
        const { type, payload } = eventFor(mock, state, i);
        return ev(type, payload);
      });
      const run = runView(mocksView, events).runs[state.runId];
      if (!run) throw new Error('run missing from the view');
      return restoreRun(mock, run);
    };

    it('a busy Practice run comes back as it was', () => {
      const state = busyRun();
      expect(roundTrip(state)).toEqual(state);
    });

    it('a run with every answer shown comes back as it was, locked', () => {
      let state = practice();
      for (let i = 0; i <= LAST; i++) {
        state = act(state, { type: 'goto', index: i }, { type: 'hint', level: 1 }, { type: 'hint', level: 2 }, { type: 'hint', level: 3 });
      }
      const back = roundTrip(state);
      expect(back).toEqual(state);
      expect(back.steps[0]!.answer).toEqual(revealAnswer(mock.steps[0]!.exercise));
    });

    it('a scored debrief comes back in the debrief with its scores', () => {
      let state = act(busyRun(), { type: 'finish' });
      state = state.steps.reduce((s, _, i) => act(s, { type: 'score', index: i, score: ((i % 3) + 1) as 1 | 2 | 3 }), state);
      expect(roundTrip(state)).toEqual(state);
    });
  });
});

describe('recordKey', () => {
  it('is a string, equal for equal records', () => {
    const a = busyRun();
    const b = busyRun();
    expect(typeof recordKey(a, 0)).toBe('string');
    expect(recordKey(a, 0)).toBe(recordKey(b, 0));
    for (let i = 0; i <= LAST; i++) expect(recordKey(a, i)).toBe(recordKey(b, i));
  });

  it('differs when the answer, hint level, check, time, or score differs', () => {
    const base = practice();
    const key = (s: RunState) => recordKey(s, 0);
    const keys = new Set([
      key(base),
      key(act(base, { type: 'answer', value: { options: ['a'] } })),
      key(act(base, { type: 'answer', value: { options: ['b'] } })),
      key(act(base, { type: 'hint', level: 1 })),
      key(act(base, { type: 'answer', value: COMPLETE }, { type: 'check' })),
      key(act(base, { type: 'tick', ms: 1000 })),
      key(act(base, { type: 'finish' }, { type: 'score', index: 0, score: 2 })),
    ]);
    expect(keys.size).toBe(7);
  });

  it('differs when the current step or the phase differs', () => {
    const base = practice();
    const moved = act(base, { type: 'goto', index: 3 });
    expect(recordKey(moved, 0)).not.toBe(recordKey(base, 0));
    expect(recordKey(act(base, { type: 'finish' }), 0)).not.toBe(recordKey(base, 0));
  });

  it('ignores other steps, so only a change to this step triggers its save', () => {
    const base = practice();
    const elsewhere = act(base, { type: 'goto', index: 3 }, { type: 'answer', value: { worthIt: false, value: null } }, { type: 'goto', index: 0 });
    expect(recordKey(elsewhere, 0)).toBe(recordKey(base, 0));
    expect(recordKey(elsewhere, 3)).not.toBe(recordKey(base, 3));
  });

  it('does not change when an action changes nothing', () => {
    const base = practice();
    const same = applyAction(mock, base, { type: 'check' });
    expect(recordKey(same, 0)).toBe(recordKey(base, 0));
  });
});

describe('mockDoneEvent', () => {
  const scoredAll = (mode: 'practice' | 'mock') => {
    const debrief = act(startRun(mock, mode, 'run-3'), { type: 'finish' });
    return debrief.steps.reduce((s, _, i) => act(s, { type: 'score', index: i, score: ((i % 3) + 1) as 1 | 2 | 3 }), debrief);
  };

  it('throws while a step is unscored', () => {
    expect(() => mockDoneEvent(mock, practice())).toThrow();
    const debrief = act(practice(), { type: 'finish' });
    expect(() => mockDoneEvent(mock, debrief)).toThrow();
    const nearly = debrief.steps.slice(0, LAST).reduce((s, _, i) => act(s, { type: 'score', index: i, score: 2 }), debrief);
    expect(() => mockDoneEvent(mock, nearly)).toThrow();
  });

  it('is a mock.done event with the self scores by step ID, once every step is scored', () => {
    const event = mockDoneEvent(mock, scoredAll('practice'));
    expect(event.type).toBe('mock.done');
    expect(event.payload.mockId).toBe(mock.id);
    expect(event.payload.runId).toBe('run-3');
    expect(event.payload.mode).toBe('practice');
    expect(event.payload.selfScores).toEqual(Object.fromEntries(mock.steps.map((s, i) => [s.id, (i % 3) + 1])));
  });

  it('carries the run\'s mode', () => {
    expect(mockDoneEvent(mock, scoredAll('mock')).payload.mode).toBe('mock');
  });

  it('passes checkPayload', () => {
    const event = mockDoneEvent(mock, scoredAll('practice'));
    expect(() => checkPayload(event.type, event.payload)).not.toThrow();
  });

  it('lands in the history through the mocks view', () => {
    const state = scoredAll('practice');
    const events = [
      ...state.steps.map((_, i) => {
        const { type, payload } = eventFor(mock, state, i);
        return ev(type, payload);
      }),
    ];
    const done = mockDoneEvent(mock, state);
    const view = runView(mocksView, [...events, ev(done.type, done.payload)]);
    expect(view.history).toHaveLength(1);
    expect(view.history[0]).toMatchObject({ runId: 'run-3', mockId: mock.id, mode: 'practice', averageScore: 1.9 });
    expect(view.resumable).toEqual({});
  });
});
