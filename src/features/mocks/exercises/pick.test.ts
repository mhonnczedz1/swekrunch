import { describe, expect, it } from 'vitest';
import { FIXTURE_MOCK } from '../testing/fixture-mock';
import { pickLogic } from './pick';
import type { ExerciseOf } from './types';

function pickStep(id: string): ExerciseOf<'pick'> {
  const exercise = FIXTURE_MOCK.steps.find((step) => step.id === id)?.exercise;
  if (exercise?.type !== 'pick') throw new Error(`${id} is not a pick step`);
  return exercise;
}

const needs = pickStep('needs'); // a, b, c are right; d to h are wrong; min 3, max 3
const nouns = pickStep('nouns'); // a to d are right; e to g are wrong; min 2, max 4

/** A pick with 4 right options and a max of 3, so only 3 of the 4 are needed. */
const roomy: ExerciseOf<'pick'> = {
  type: 'pick',
  prompt: 'Pick up to 3.',
  min: 2,
  max: 3,
  options: [
    { id: 'a', text: 'A', why: 'Why a.', correct: true },
    { id: 'b', text: 'B', why: 'Why b.', correct: true },
    { id: 'c', text: 'C', why: 'Why c.', correct: true },
    { id: 'd', text: 'D', why: 'Why d.', correct: true },
    { id: 'e', text: 'E', why: 'Why e.', correct: false },
  ],
};

const whyOf = (ex: ExerciseOf<'pick'>, id: string) => ex.options.find((option) => option.id === id)!.why;

describe('pickLogic.empty', () => {
  it('starts with nothing picked', () => {
    expect(pickLogic.empty(needs)).toEqual({ options: [] });
  });
});

describe('pickLogic.check', () => {
  it('is right for the three right picks', () => {
    const result = pickLogic.check(needs, { options: ['a', 'b', 'c'] });
    expect(result.verdict).toBe('right');
    expect(result.notes.every((note) => note.ok)).toBe(true);
    expect(result.notes.map((note) => note.ref).sort()).toEqual(['a', 'b', 'c']);
  });

  it('is right whatever order the right picks came in', () => {
    expect(pickLogic.check(needs, { options: ['c', 'a', 'b'] }).verdict).toBe('right');
  });

  it('is partly for two right picks and one wrong pick, with 4 notes (3 picked, 1 missed)', () => {
    const result = pickLogic.check(needs, { options: ['a', 'b', 'd'] });
    expect(result.verdict).toBe('partly');
    expect(result.notes).toHaveLength(4);
    expect(result.notes.map((note) => [note.ref, note.ok])).toEqual([
      ['a', true],
      ['b', true],
      ['d', false],
      ['c', false],
    ]);
  });

  it('gives each note the why of its option, for picked and for missed options', () => {
    const result = pickLogic.check(needs, { options: ['a', 'b', 'd'] });
    for (const note of result.notes) expect(note.why).toBe(whyOf(needs, note.ref));
    expect(result.notes.every((note) => note.label.length > 0)).toBe(true);
  });

  it('is wrong for three wrong picks, with 3 picked notes and all 3 right options missed', () => {
    const result = pickLogic.check(needs, { options: ['d', 'e', 'f'] });
    expect(result.verdict).toBe('wrong');
    expect(result.notes.map((note) => [note.ref, note.ok])).toEqual([
      ['d', false],
      ['e', false],
      ['f', false],
      ['a', false],
      ['b', false],
      ['c', false],
    ]);
  });

  it('lists missed right options in file order', () => {
    const result = pickLogic.check(needs, { options: ['b'] });
    expect(result.notes.map((note) => note.ref)).toEqual(['b', 'a', 'c']);
  });

  it('is partly when only some right options are picked, with no wrong pick', () => {
    expect(pickLogic.check(needs, { options: ['a', 'c'] }).verdict).toBe('partly');
    expect(pickLogic.check(needs, { options: ['b'] }).verdict).toBe('partly');
  });

  it('is partly for all three right picks plus one wrong pick', () => {
    const result = pickLogic.check(needs, { options: ['a', 'b', 'c', 'h'] });
    expect(result.verdict).toBe('partly');
    expect(result.notes.find((note) => note.ref === 'h')?.ok).toBe(false);
  });

  it('is wrong for an empty answer', () => {
    const result = pickLogic.check(needs, { options: [] });
    expect(result.verdict).toBe('wrong');
    expect(result.notes.map((note) => note.ref)).toEqual(['a', 'b', 'c']);
  });

  it('does not throw for an option ID the exercise does not have', () => {
    expect(() => pickLogic.check(needs, { options: ['zz', 'a'] })).not.toThrow();
    expect(pickLogic.check(needs, { options: ['zz', 'a'] }).verdict).not.toBe('right');
  });

  it('asks for only as many as max when more options are right than max allows', () => {
    for (const picks of [
      ['a', 'b', 'c'],
      ['a', 'b', 'd'],
      ['b', 'c', 'd'],
      ['a', 'c', 'd'],
    ]) {
      expect(pickLogic.check(roomy, { options: picks }).verdict, picks.join()).toBe('right');
    }
  });

  it('is partly for 2 right picks when the exercise needs 3', () => {
    const result = pickLogic.check(roomy, { options: ['a', 'd'] });
    expect(result.verdict).toBe('partly');
    expect(pickLogic.fill(roomy, { options: ['a', 'd'] })).toBe('complete'); // min is 2, need is 3
  });

  it('is partly when 3 are picked but one is the wrong option', () => {
    expect(pickLogic.check(roomy, { options: ['a', 'b', 'e'] }).verdict).toBe('partly');
  });

  it('is wrong for the wrong option alone', () => {
    expect(pickLogic.check(roomy, { options: ['e'] }).verdict).toBe('wrong');
  });

  it('needs all four right options on nouns, but fills at two', () => {
    expect(pickLogic.check(nouns, { options: ['a', 'b', 'c', 'd'] }).verdict).toBe('right');
    expect(pickLogic.check(nouns, { options: ['a', 'b'] }).verdict).toBe('partly');
    expect(pickLogic.fill(nouns, { options: ['a', 'b'] })).toBe('complete');
  });
});

describe('pickLogic.check with repeated IDs', () => {
  it('counts a repeated right option once, so it cannot reach the needed hits', () => {
    expect(pickLogic.check(needs, { options: ['a', 'a', 'a'] }).verdict).toBe('partly');
  });
});

describe('pickLogic.fill', () => {
  it('is empty, partial, and complete at 0, 2, and 3 picks on needs', () => {
    expect(pickLogic.fill(needs, { options: [] })).toBe('empty');
    expect(pickLogic.fill(needs, { options: ['a', 'b'] })).toBe('partial');
    expect(pickLogic.fill(needs, { options: ['a', 'b', 'c'] })).toBe('complete');
  });

  it('is partial at 1 pick', () => {
    expect(pickLogic.fill(needs, { options: ['d'] })).toBe('partial');
  });

  it('is complete at min on nouns (2), and stays complete above it', () => {
    expect(pickLogic.fill(nouns, { options: ['a'] })).toBe('partial');
    expect(pickLogic.fill(nouns, { options: ['a', 'b'] })).toBe('complete');
    expect(pickLogic.fill(nouns, { options: ['a', 'b', 'c', 'd'] })).toBe('complete');
  });

  it('does not care whether the picks are right', () => {
    expect(pickLogic.fill(needs, { options: ['d', 'e', 'f'] })).toBe('complete');
  });
});

describe('pickLogic.restore', () => {
  it('drops unknown IDs and repeats, keeping only the first of a repeat', () => {
    expect(pickLogic.restore(needs, { options: ['zz', 'a', 'a'] })).toEqual({ options: ['a'] });
  });

  it('keeps the order picked', () => {
    expect(pickLogic.restore(needs, { options: ['c', 'a', 'b'] })).toEqual({ options: ['c', 'a', 'b'] });
  });

  it('keeps the first pick of a repeat in place', () => {
    expect(pickLogic.restore(needs, { options: ['b', 'a', 'b', 'c'] })).toEqual({ options: ['b', 'a', 'c'] });
  });

  it('gives empty for a bad shape', () => {
    const empty = pickLogic.empty(needs);
    for (const raw of ['nonsense', 42, null, undefined, true, [], ['a'], {}, { options: 'a' }, { options: null }, { options: { 0: 'a' } }]) {
      expect(pickLogic.restore(needs, raw), JSON.stringify(raw)).toEqual(empty);
    }
  });

  it('drops entries that are not strings', () => {
    expect(pickLogic.restore(needs, { options: [1, null, 'a', undefined, { id: 'b' }, ['c'], 'b'] })).toEqual({
      options: ['a', 'b'],
    });
  });

  it('drops IDs that differ only in case, or by spaces', () => {
    expect(pickLogic.restore(needs, { options: ['A', ' a', 'a ', 'a'] })).toEqual({ options: ['a'] });
  });

  it('cuts 5 known IDs to max (3), keeping the first 3', () => {
    expect(pickLogic.restore(needs, { options: ['d', 'a', 'e', 'b', 'c'] })).toEqual({ options: ['d', 'a', 'e'] });
  });

  it('counts only known, new IDs toward max', () => {
    expect(pickLogic.restore(needs, { options: ['zz', 'a', 'a', 'yy', 'b', 'c', 'd'] })).toEqual({
      options: ['a', 'b', 'c'],
    });
  });

  it('keeps all picks that fit in max', () => {
    expect(pickLogic.restore(nouns, { options: ['a', 'b', 'c', 'd', 'e'] })).toEqual({ options: ['a', 'b', 'c', 'd'] });
  });

  it('ignores extra keys', () => {
    expect(pickLogic.restore(needs, { options: ['a'], extra: 1 })).toEqual({ options: ['a'] });
  });

  it('does not change what it is given', () => {
    const raw = { options: ['zz', 'a', 'a'] };
    pickLogic.restore(needs, raw);
    expect(raw).toEqual({ options: ['zz', 'a', 'a'] });
  });

  it('gives back what the answer was saved as', () => {
    const answer = { options: ['b', 'c', 'a'] };
    expect(pickLogic.restore(needs, JSON.parse(JSON.stringify(answer)))).toEqual(answer);
  });
});

describe('pickLogic.reveal', () => {
  it('is the first need correct options in file order', () => {
    expect(pickLogic.reveal(needs)).toEqual({ options: ['a', 'b', 'c'] });
    expect(pickLogic.reveal(nouns)).toEqual({ options: ['a', 'b', 'c', 'd'] });
  });

  it('stops at max when more options are right than max allows', () => {
    expect(pickLogic.reveal(roomy)).toEqual({ options: ['a', 'b', 'c'] });
  });

  it('passes its own check, and is complete', () => {
    for (const ex of [needs, nouns, roomy]) {
      const answer = pickLogic.reveal(ex);
      expect(pickLogic.check(ex, answer).verdict).toBe('right');
      expect(pickLogic.fill(ex, answer)).toBe('complete');
    }
  });

  it('survives a restore unchanged', () => {
    for (const ex of [needs, nouns, roomy]) {
      expect(pickLogic.restore(ex, pickLogic.reveal(ex))).toEqual(pickLogic.reveal(ex));
    }
  });
});
