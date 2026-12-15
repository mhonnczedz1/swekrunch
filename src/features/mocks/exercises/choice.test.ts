import { describe, expect, it } from 'vitest';
import { FIXTURE_MOCK } from '../testing/fixture-mock';
import { choiceLogic } from './choice';
import type { ExerciseOf } from './types';

function choiceStep(id: string): ExerciseOf<'choice'> {
  const exercise = FIXTURE_MOCK.steps.find((step) => step.id === id)?.exercise;
  if (exercise?.type !== 'choice') throw new Error(`${id} is not a choice step`);
  return exercise;
}

const shape = choiceStep('shape'); // answer a; options a to d
const whyOf = (id: string) => shape.options.find((option) => option.id === id)!.why;

describe('choiceLogic.empty', () => {
  it('starts with nothing chosen', () => {
    expect(choiceLogic.empty(shape)).toEqual({ option: null });
  });
});

describe('choiceLogic.check', () => {
  it('is right for the answer, with one note carrying its why', () => {
    const result = choiceLogic.check(shape, { option: 'a' });
    expect(result.verdict).toBe('right');
    expect(result.notes).toHaveLength(1);
    expect(result.notes[0]).toMatchObject({ ref: 'a', ok: true, why: whyOf('a') });
    expect(result.notes[0]!.label.length).toBeGreaterThan(0);
  });

  it('is wrong for any other option, with a note for the chosen option and one for the right option', () => {
    for (const id of ['b', 'c', 'd']) {
      const result = choiceLogic.check(shape, { option: id });
      expect(result.verdict, id).toBe('wrong');
      expect(result.notes, id).toHaveLength(2);
      expect(result.notes[0], id).toMatchObject({ ref: id, ok: false, why: whyOf(id) });
      expect(result.notes[1], id).toMatchObject({ ref: 'a', why: whyOf('a') });
    }
  });

  it('never gives "partly"', () => {
    for (const id of ['a', 'b', 'c', 'd', null]) {
      expect(choiceLogic.check(shape, { option: id }).verdict).not.toBe('partly');
    }
  });

  it('is wrong, and does not throw, when nothing is chosen', () => {
    const result = choiceLogic.check(shape, { option: null });
    expect(result.verdict).toBe('wrong');
    expect(result.notes.some((note) => note.ref === 'a' && note.why === whyOf('a'))).toBe(true);
  });

  it('is not right for an option ID the exercise does not have, and does not throw', () => {
    expect(() => choiceLogic.check(shape, { option: 'zz' })).not.toThrow();
    expect(choiceLogic.check(shape, { option: 'zz' }).verdict).toBe('wrong');
  });
});

describe('choiceLogic.fill', () => {
  it('is empty with nothing chosen, and complete once something is', () => {
    expect(choiceLogic.fill(shape, { option: null })).toBe('empty');
    expect(choiceLogic.fill(shape, { option: 'b' })).toBe('complete');
    expect(choiceLogic.fill(shape, { option: 'a' })).toBe('complete');
  });
});

describe('choiceLogic.restore', () => {
  it('keeps a known option', () => {
    expect(choiceLogic.restore(shape, { option: 'c' })).toEqual({ option: 'c' });
  });

  it('drops an option ID the exercise does not have', () => {
    expect(choiceLogic.restore(shape, { option: 'zz' })).toEqual({ option: null });
    expect(choiceLogic.restore(shape, { option: 'e' })).toEqual({ option: null });
    expect(choiceLogic.restore(shape, { option: 'A' })).toEqual({ option: null });
    expect(choiceLogic.restore(shape, { option: '' })).toEqual({ option: null });
  });

  it('gives empty for a bad shape', () => {
    const empty = choiceLogic.empty(shape);
    for (const raw of ['nonsense', 'a', 3, null, undefined, [], ['a'], {}, { option: 1 }, { option: ['a'] }, { option: { id: 'a' } }, { options: ['a'] }]) {
      expect(choiceLogic.restore(shape, raw), JSON.stringify(raw)).toEqual(empty);
    }
  });

  it('keeps null as null', () => {
    expect(choiceLogic.restore(shape, { option: null })).toEqual({ option: null });
  });

  it('ignores extra keys', () => {
    expect(choiceLogic.restore(shape, { option: 'b', extra: true })).toEqual({ option: 'b' });
  });

  it('does not change what it is given', () => {
    const raw = { option: 'zz' };
    choiceLogic.restore(shape, raw);
    expect(raw).toEqual({ option: 'zz' });
  });

  it('gives back what the answer was saved as', () => {
    for (const id of ['a', 'b', 'c', 'd']) {
      expect(choiceLogic.restore(shape, JSON.parse(JSON.stringify({ option: id })))).toEqual({ option: id });
    }
  });
});

describe('choiceLogic.reveal', () => {
  it('is the right option', () => {
    expect(choiceLogic.reveal(shape)).toEqual({ option: 'a' });
  });

  it('passes its own check, and is complete', () => {
    const answer = choiceLogic.reveal(shape);
    expect(choiceLogic.check(shape, answer).verdict).toBe('right');
    expect(choiceLogic.fill(shape, answer)).toBe('complete');
  });

  it('follows the exercise, not option order', () => {
    const other: ExerciseOf<'choice'> = { ...shape, answer: 'c' };
    expect(choiceLogic.reveal(other)).toEqual({ option: 'c' });
    expect(choiceLogic.check(other, { option: 'c' }).verdict).toBe('right');
    expect(choiceLogic.check(other, { option: 'a' }).verdict).toBe('wrong');
  });
});
