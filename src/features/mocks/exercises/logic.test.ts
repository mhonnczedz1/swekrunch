import { describe, expect, it } from 'vitest';
import type { MockExercise } from '@/content/schema';
import { FIXTURE_MOCK } from '../testing/fixture-mock';
import { API_EXERCISE, ORDER_EXERCISE } from '../testing/puzzle-fixture';
import { EXERCISE_LOGIC, checkExercise, emptyAnswer, fillOf, restoreAnswer, revealAnswer } from './logic';
import type { ExerciseType } from './types';

const stepExercise = (id: string): MockExercise => {
  const step = FIXTURE_MOCK.steps.find((s) => s.id === id);
  if (!step) throw new Error(`no step ${id}`);
  return step.exercise;
};

/** One example of each of the seven exercise types. */
const EXAMPLES: [ExerciseType, MockExercise][] = [
  ['choice', stepExercise('shape')],
  ['pick', stepExercise('needs')],
  ['targets', stepExercise('qualities')],
  ['numeric', stepExercise('math-yes')],
  ['order', ORDER_EXERCISE],
  ['api', API_EXERCISE],
  ['deep-dives', stepExercise('dives')],
];
// The numeric type has two shapes (Yes with a number, No with none), so both run too.
const ALL_EXAMPLES: [string, MockExercise][] = [...EXAMPLES, ['numeric (no)', stepExercise('math-no')]];

const BAD_RAW: unknown[] = [undefined, null, 0, 42, 'text', true, [], [1, 2, 3], {}, { unrelated: 1 }, () => 1];

describe('EXERCISE_LOGIC', () => {
  it('has a kit for each of the seven types, and no others', () => {
    expect(Object.keys(EXERCISE_LOGIC).sort()).toEqual(
      ['api', 'choice', 'deep-dives', 'numeric', 'order', 'pick', 'targets'],
    );
  });

  it('has the five methods on every kit', () => {
    for (const logic of Object.values(EXERCISE_LOGIC)) {
      for (const name of ['empty', 'restore', 'fill', 'check', 'reveal'] as const) {
        expect(typeof logic[name], name).toBe('function');
      }
    }
  });

  it('covers every type that the examples use', () => {
    expect(EXAMPLES.map(([type]) => type).sort()).toEqual(Object.keys(EXERCISE_LOGIC).sort());
    for (const [type, ex] of EXAMPLES) expect(ex.type).toBe(type);
  });
});

describe.each(ALL_EXAMPLES)('the registry on a %s exercise', (_label, ex) => {
  it('reveals an answer that passes its own check', () => {
    const result = checkExercise(ex, revealAnswer(ex));
    expect(result.verdict).toBe('right');
  });

  it('reveals an answer that fills the exercise', () => {
    expect(fillOf(ex, revealAnswer(ex))).toBe('complete');
  });

  it('starts empty', () => {
    expect(fillOf(ex, emptyAnswer(ex))).toBe('empty');
  });

  it('does not pass a check with nothing answered', () => {
    expect(checkExercise(ex, emptyAnswer(ex)).verdict).not.toBe('right');
  });

  it('restores undefined to the empty answer', () => {
    expect(restoreAnswer(ex, undefined)).toEqual(emptyAnswer(ex));
  });

  it('restores any bad shape to the empty answer, and never throws', () => {
    for (const raw of BAD_RAW) {
      let restored: unknown;
      expect(() => {
        restored = restoreAnswer(ex, raw);
      }).not.toThrow();
      expect(restored).toEqual(emptyAnswer(ex));
    }
  });

  it('keeps the revealed answer whole through restore', () => {
    expect(restoreAnswer(ex, revealAnswer(ex))).toEqual(revealAnswer(ex));
  });

  it('keeps the revealed answer whole through a JSON round trip, as it is stored', () => {
    const stored = JSON.parse(JSON.stringify(revealAnswer(ex))) as unknown;
    expect(restoreAnswer(ex, stored)).toEqual(revealAnswer(ex));
    expect(checkExercise(ex, restoreAnswer(ex, stored)).verdict).toBe('right');
  });

  it('does not change the exercise content when answers are made and checked', () => {
    const before = structuredClone(ex);
    checkExercise(ex, revealAnswer(ex));
    checkExercise(ex, emptyAnswer(ex));
    restoreAnswer(ex, revealAnswer(ex));
    expect(ex).toEqual(before);
  });
});

describe('the registry sends each call to the right kit', () => {
  it('matches the kit of the exercise type', () => {
    for (const [type, ex] of EXAMPLES) {
      const logic = EXERCISE_LOGIC[type] as unknown as {
        empty(e: MockExercise): unknown;
        reveal(e: MockExercise): unknown;
        check(e: MockExercise, a: unknown): unknown;
      };
      expect(emptyAnswer(ex), type).toEqual(logic.empty(ex));
      expect(revealAnswer(ex), type).toEqual(logic.reveal(ex));
      expect(checkExercise(ex, revealAnswer(ex)), type).toEqual(logic.check(ex, logic.reveal(ex)));
    }
  });

  it('gives an answer of the right shape per type', () => {
    expect(emptyAnswer(stepExercise('shape'))).toEqual({ option: null });
    expect(emptyAnswer(stepExercise('needs'))).toEqual({ options: [] });
    expect(emptyAnswer(stepExercise('math-yes'))).toEqual({ worthIt: null, value: null });
    expect(emptyAnswer(ORDER_EXERCISE)).toEqual({ placed: [] });
    expect(emptyAnswer(API_EXERCISE)).toEqual({ endpoints: { create: [], read: [] } });
  });

  it('does not accept an answer of another type as right', () => {
    const choice = stepExercise('shape');
    const wrongShape = revealAnswer(ORDER_EXERCISE);
    expect(() => restoreAnswer(choice, wrongShape)).not.toThrow();
    expect(restoreAnswer(choice, wrongShape)).toEqual(emptyAnswer(choice));
    expect(restoreAnswer(API_EXERCISE, revealAnswer(ORDER_EXERCISE))).toEqual(emptyAnswer(API_EXERCISE));
    expect(restoreAnswer(ORDER_EXERCISE, revealAnswer(stepExercise('needs')))).toEqual(emptyAnswer(ORDER_EXERCISE));
  });
});

describe('every fixture step', () => {
  it('reveals an answer that passes, restores whole, and starts empty', () => {
    for (const step of FIXTURE_MOCK.steps) {
      const ex = step.exercise;
      expect(checkExercise(ex, revealAnswer(ex)).verdict, step.id).toBe('right');
      expect(restoreAnswer(ex, revealAnswer(ex)), step.id).toEqual(revealAnswer(ex));
      expect(fillOf(ex, emptyAnswer(ex)), step.id).toBe('empty');
      expect(restoreAnswer(ex, undefined), step.id).toEqual(emptyAnswer(ex));
    }
  });
});
