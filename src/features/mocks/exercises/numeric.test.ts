import { describe, expect, it } from 'vitest';
import { FIXTURE_MOCK } from '../testing/fixture-mock';
import { numericLogic } from './numeric';
import type { AnswerOf, ExerciseOf } from './types';

function numericStep(id: string): ExerciseOf<'numeric'> {
  const exercise = FIXTURE_MOCK.steps.find((step) => step.id === id)?.exercise;
  if (exercise?.type !== 'numeric') throw new Error(`${id} is not a numeric step`);
  return exercise;
}

// math-yes: worth it, answer 2000 reads per second, tolerance 0.1.
// math-no: not worth it, so no answer, tolerance, unit, or working.
const yes = numericStep('math-yes');
const no = numericStep('math-no');

const ans = (worthIt: boolean | null, value: number | null = null): AnswerOf<'numeric'> => ({ worthIt, value });
const refs = (notes: { ref: string }[]) => notes.map((note) => note.ref);

describe('numericLogic.empty', () => {
  it('starts unanswered', () => {
    expect(numericLogic.empty(yes)).toEqual({ worthIt: null, value: null });
    expect(numericLogic.empty(no)).toEqual({ worthIt: null, value: null });
  });
});

describe('numericLogic.fill', () => {
  it('is empty until the yes or no question is answered', () => {
    expect(numericLogic.fill(yes, ans(null))).toBe('empty');
    expect(numericLogic.fill(no, ans(null))).toBe('empty');
  });

  it('is partial after Yes with no value, and complete once a value is entered', () => {
    expect(numericLogic.fill(yes, ans(true))).toBe('partial');
    expect(numericLogic.fill(yes, ans(true, 2000))).toBe('complete');
    expect(numericLogic.fill(yes, ans(true, 0))).toBe('complete');
  });

  it('is complete after No', () => {
    expect(numericLogic.fill(yes, ans(false))).toBe('complete');
    expect(numericLogic.fill(no, ans(false))).toBe('complete');
  });

  it('follows what the learner answered, not the right answer', () => {
    expect(numericLogic.fill(no, ans(true))).toBe('partial');
    expect(numericLogic.fill(no, ans(true, 5))).toBe('complete');
  });
});

describe('numericLogic.check on math-yes (worth it, 2000 within 10%)', () => {
  it('is right for Yes and a value inside the tolerance', () => {
    for (const value of [2000, 1800, 2200, 1900, 2150]) {
      expect(numericLogic.check(yes, ans(true, value)).verdict, String(value)).toBe('right');
    }
  });

  it('is partly for Yes and a value outside the tolerance', () => {
    for (const value of [1799, 2201, 20, 20_000, 0, -2000]) {
      expect(numericLogic.check(yes, ans(true, value)).verdict, String(value)).toBe('partly');
    }
  });

  it('is partly for Yes and no value', () => {
    expect(numericLogic.check(yes, ans(true)).verdict).toBe('partly');
  });

  it('is wrong for No, whatever the value', () => {
    expect(numericLogic.check(yes, ans(false)).verdict).toBe('wrong');
    expect(numericLogic.check(yes, ans(false, 2000)).verdict).toBe('wrong');
  });

  it('is wrong when nothing is answered', () => {
    expect(numericLogic.check(yes, ans(null)).verdict).toBe('wrong');
  });

  it('gives a worth-it note then a value note, with the right labels and whys', () => {
    const result = numericLogic.check(yes, ans(true, 2000));
    expect(refs(result.notes)).toEqual(['worth-it', 'value']);
    expect(result.notes.map((note) => note.ok)).toEqual([true, true]);
    expect(result.notes[0]!.why).toBe(yes.worthIt.why);
    expect(result.notes[0]!.label.length).toBeGreaterThan(0);
    expect(result.notes[1]!.label).toBe('2000 reads per second');
    expect(result.notes[1]!.why).toBe(yes.working);
  });

  it('marks the value note not ok when the value is outside the tolerance, and keeps worth-it ok', () => {
    const result = numericLogic.check(yes, ans(true, 500));
    expect(refs(result.notes)).toEqual(['worth-it', 'value']);
    expect(result.notes.map((note) => note.ok)).toEqual([true, false]);
    expect(result.notes[1]!.why).toBe(yes.working);
  });

  it('marks the worth-it note not ok after No, and still shows the value note', () => {
    const result = numericLogic.check(yes, ans(false));
    expect(refs(result.notes)).toEqual(['worth-it', 'value']);
    expect(result.notes[0]!.ok).toBe(false);
    expect(result.notes[0]!.why).toBe(yes.worthIt.why);
    expect(result.notes[1]!.label).toBe('2000 reads per second');
  });

  it('shows the value note even when Yes has no value', () => {
    const result = numericLogic.check(yes, ans(true));
    expect(refs(result.notes)).toEqual(['worth-it', 'value']);
    expect(result.notes.map((note) => note.ok)).toEqual([true, false]);
  });
});

describe('numericLogic.check on math-no (not worth it)', () => {
  it('is right for No, with only the worth-it note', () => {
    const result = numericLogic.check(no, ans(false));
    expect(result.verdict).toBe('right');
    expect(refs(result.notes)).toEqual(['worth-it']);
    expect(result.notes[0]!.ok).toBe(true);
    expect(result.notes[0]!.why).toBe(no.worthIt.why);
  });

  it('is wrong for Yes, with or without a value', () => {
    for (const answer of [ans(true), ans(true, 100), ans(true, 0)]) {
      const result = numericLogic.check(no, answer);
      expect(result.verdict).toBe('wrong');
      expect(refs(result.notes)).toEqual(['worth-it']);
      expect(result.notes[0]!.ok).toBe(false);
      expect(result.notes[0]!.why).toBe(no.worthIt.why);
    }
  });

  it('is wrong when nothing is answered', () => {
    expect(numericLogic.check(no, ans(null)).verdict).toBe('wrong');
  });
});

describe('numericLogic.restore', () => {
  it('keeps a valid answer', () => {
    expect(numericLogic.restore(yes, { worthIt: true, value: 2000 })).toEqual({ worthIt: true, value: 2000 });
    expect(numericLogic.restore(yes, { worthIt: false, value: null })).toEqual({ worthIt: false, value: null });
  });

  it('gives empty for a bad shape, and never throws', () => {
    for (const raw of [undefined, null, 5, 'x', true, [], [1, 2], () => 1, {}]) {
      expect(numericLogic.restore(yes, raw)).toEqual({ worthIt: null, value: null });
    }
  });

  it('drops a worthIt that is not a boolean', () => {
    expect(numericLogic.restore(yes, { worthIt: 'yes', value: null })).toEqual({ worthIt: null, value: null });
    expect(numericLogic.restore(yes, { worthIt: 1, value: null })).toEqual({ worthIt: null, value: null });
  });

  it('drops a value that is not a finite number', () => {
    for (const value of ['2000', NaN, Infinity, -Infinity, {}, [], true]) {
      expect(numericLogic.restore(yes, { worthIt: true, value }), String(value)).toEqual({ worthIt: true, value: null });
    }
  });

  it('survives a storage round trip (JSON turns NaN into null)', () => {
    const stored = JSON.parse(JSON.stringify({ worthIt: true, value: NaN })) as unknown;
    expect(numericLogic.restore(yes, stored)).toEqual({ worthIt: true, value: null });
  });
});

describe('numericLogic.reveal', () => {
  it('shows Yes and the answer for math-yes, and passes its own check', () => {
    const revealed = numericLogic.reveal(yes);
    expect(revealed).toEqual({ worthIt: true, value: 2000 });
    expect(numericLogic.check(yes, revealed).verdict).toBe('right');
    expect(numericLogic.fill(yes, revealed)).toBe('complete');
  });

  it('shows No and a null value for math-no, and passes its own check', () => {
    const revealed = numericLogic.reveal(no);
    expect(revealed).toEqual({ worthIt: false, value: null });
    expect(numericLogic.check(no, revealed).verdict).toBe('right');
    expect(numericLogic.fill(no, revealed)).toBe('complete');
  });

  it('is kept whole by restore', () => {
    expect(numericLogic.restore(yes, numericLogic.reveal(yes))).toEqual(numericLogic.reveal(yes));
    expect(numericLogic.restore(no, numericLogic.reveal(no))).toEqual(numericLogic.reveal(no));
  });
});
