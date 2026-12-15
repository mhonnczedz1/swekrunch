import { describe, expect, it } from 'vitest';
import { FIXTURE_MOCK } from '../testing/fixture-mock';
import { targetsLogic } from './targets';
import type { AnswerOf, ExerciseOf } from './types';

function targetsStep(id: string): ExerciseOf<'targets'> {
  const exercise = FIXTURE_MOCK.steps.find((step) => step.id === id)?.exercise;
  if (exercise?.type !== 'targets') throw new Error(`${id} is not a targets step`);
  return exercise;
}

// qualities: a, b, c are right (ranges 50 to 300, 99 to 99.9, and 0 to 0); d, e, f are wrong. min 3, max 5.
const qualities = targetsStep('qualities');

const option = (id: string) => qualities.options.find((o) => o.id === id)!;
const valueOf = (answer: AnswerOf<'targets'>, id: string) => answer.values[id] ?? null;

/** The three right options with a value inside each range. */
const good: AnswerOf<'targets'> = { options: ['a', 'b', 'c'], values: { a: 100, b: 99.5, c: 0 } };
const withValues = (values: Record<string, number | null>, options = ['a', 'b', 'c']): AnswerOf<'targets'> => ({
  options,
  values: { ...good.values, ...values },
});

describe('targetsLogic.empty', () => {
  it('starts with nothing picked and no values', () => {
    const answer = targetsLogic.empty(qualities);
    expect(answer.options).toEqual([]);
    expect(Object.values(answer.values).every((value) => value === null)).toBe(true);
  });
});

describe('targetsLogic.check', () => {
  it('is right when the right options are picked and every value is in range', () => {
    const result = targetsLogic.check(qualities, good);
    expect(result.verdict).toBe('right');
    expect(result.notes.map((note) => [note.ref, note.ok])).toEqual([
      ['a', true],
      ['b', true],
      ['c', true],
    ]);
  });

  it('gives picked right options in range the why of the option', () => {
    const result = targetsLogic.check(qualities, good);
    for (const note of result.notes) expect(note.why).toBe(option(note.ref).why);
  });

  it('is partly when one value is above its max, and that note carries the target why', () => {
    const result = targetsLogic.check(qualities, withValues({ a: 301 }));
    expect(result.verdict).toBe('partly');
    const note = result.notes.find((n) => n.ref === 'a')!;
    expect(note.ok).toBe(false);
    expect(note.why).toBe(option('a').target.why);
    expect(result.notes.filter((n) => n.ref !== 'a').every((n) => n.ok)).toBe(true);
  });

  it('is partly when a value is below its min', () => {
    const result = targetsLogic.check(qualities, withValues({ b: 98.9 }));
    expect(result.verdict).toBe('partly');
    expect(result.notes.find((n) => n.ref === 'b')).toMatchObject({ ok: false, why: option('b').target.why });
  });

  it('treats a value exactly at min or at max as in range', () => {
    expect(targetsLogic.check(qualities, withValues({ a: 50 })).verdict).toBe('right');
    expect(targetsLogic.check(qualities, withValues({ a: 300 })).verdict).toBe('right');
    expect(targetsLogic.check(qualities, withValues({ b: 99 })).verdict).toBe('right');
    expect(targetsLogic.check(qualities, withValues({ b: 99.9 })).verdict).toBe('right');
  });

  it('treats a value just outside the range as out of range', () => {
    expect(targetsLogic.check(qualities, withValues({ a: 49.999 })).verdict).toBe('partly');
    expect(targetsLogic.check(qualities, withValues({ a: 300.001 })).verdict).toBe('partly');
  });

  it('accepts only 0 for a target whose min and max are both 0', () => {
    expect(targetsLogic.check(qualities, withValues({ c: 0 })).verdict).toBe('right');
    expect(targetsLogic.check(qualities, withValues({ c: 1 })).verdict).toBe('partly');
    expect(targetsLogic.check(qualities, withValues({ c: -1 })).verdict).toBe('partly');
  });

  it('is partly when two values are out of range, and each note says so', () => {
    const result = targetsLogic.check(qualities, withValues({ a: 1000, b: 50 }));
    expect(result.verdict).toBe('partly');
    expect(result.notes.filter((n) => !n.ok).map((n) => n.ref)).toEqual(['a', 'b']);
  });

  it('is partly for two right options with in-range values, and notes the missed one', () => {
    const result = targetsLogic.check(qualities, { options: ['a', 'b'], values: { a: 100, b: 99.5 } });
    expect(result.verdict).toBe('partly');
    expect(result.notes.map((n) => [n.ref, n.ok])).toEqual([
      ['a', true],
      ['b', true],
      ['c', false],
    ]);
    expect(result.notes[2]!.why).toBe(option('c').why);
  });

  it('is partly when a wrong option is picked with the three right ones, and ignores the wrong one\'s value', () => {
    const picks = ['a', 'b', 'c', 'e'];
    const inRange = targetsLogic.check(qualities, { options: picks, values: { ...good.values, e: 5000 } });
    const outOfRange = targetsLogic.check(qualities, { options: picks, values: { ...good.values, e: 1 } });
    expect(inRange.verdict).toBe('partly');
    expect(outOfRange.verdict).toBe('partly');
    expect(inRange.notes.find((n) => n.ref === 'e')).toMatchObject({ ok: false, why: option('e').why });
  });

  it('is wrong when only wrong options are picked, whatever their values', () => {
    const result = targetsLogic.check(qualities, { options: ['d', 'e', 'f'], values: { d: 2.5, e: 5000, f: 50 } });
    expect(result.verdict).toBe('wrong');
    expect(result.notes.map((n) => n.ref)).toEqual(['d', 'e', 'f', 'a', 'b', 'c']);
    expect(result.notes.every((n) => !n.ok)).toBe(true);
  });

  it('does not accept 0 for a right option whose range starts above 0', () => {
    const result = targetsLogic.check(qualities, withValues({ a: 0 }));
    expect(result.verdict).toBe('partly');
  });

  it('is not right when a picked right option has no value, and does not throw', () => {
    const answer: AnswerOf<'targets'> = { options: ['a', 'b', 'c'], values: { a: 100, b: null } };
    expect(() => targetsLogic.check(qualities, answer)).not.toThrow();
    expect(targetsLogic.check(qualities, answer).verdict).not.toBe('right');
  });

  it('is wrong for no picks', () => {
    expect(targetsLogic.check(qualities, targetsLogic.empty(qualities)).verdict).toBe('wrong');
  });
});

describe('targetsLogic.fill', () => {
  it('is empty with no picks', () => {
    expect(targetsLogic.fill(qualities, targetsLogic.empty(qualities))).toBe('empty');
    expect(targetsLogic.fill(qualities, { options: [], values: { a: 100 } })).toBe('empty');
  });

  it('is complete with min picks and a value for each', () => {
    expect(targetsLogic.fill(qualities, good)).toBe('complete');
  });

  it('is partial when a picked option has no value, whether it is null or missing', () => {
    expect(targetsLogic.fill(qualities, withValues({ c: null }))).toBe('partial');
    expect(targetsLogic.fill(qualities, { options: ['a', 'b', 'c'], values: { a: 100, b: 99.5 } })).toBe('partial');
  });

  it('is partial below min, even with every value filled in', () => {
    expect(targetsLogic.fill(qualities, { options: ['a', 'b'], values: { a: 100, b: 99.5 } })).toBe('partial');
    expect(targetsLogic.fill(qualities, { options: ['a'], values: { a: 100 } })).toBe('partial');
  });

  it('is partial with a pick and no values at all', () => {
    expect(targetsLogic.fill(qualities, { options: ['a', 'b', 'c'], values: {} })).toBe('partial');
  });

  it('needs a value for every pick above min, up to max', () => {
    const five = ['a', 'b', 'c', 'd', 'e'];
    const values = { a: 100, b: 99.5, c: 0, d: 2, e: 5000 };
    expect(targetsLogic.fill(qualities, { options: five, values })).toBe('complete');
    expect(targetsLogic.fill(qualities, { options: five, values: { ...values, e: null } })).toBe('partial');
  });

  it('does not need values for options that are not picked', () => {
    expect(targetsLogic.fill(qualities, withValues({ d: null, e: null }))).toBe('complete');
  });

  it('does not care whether the picks or values are right', () => {
    expect(targetsLogic.fill(qualities, { options: ['d', 'e', 'f'], values: { d: 1, e: 1, f: 1 } })).toBe('complete');
    expect(targetsLogic.fill(qualities, withValues({ a: 99999 }))).toBe('complete');
  });
});

describe('targetsLogic.restore', () => {
  it('keeps picks and their numeric values', () => {
    const restored = targetsLogic.restore(qualities, { options: ['a', 'b'], values: { a: 120, b: 99.5 } });
    expect(restored.options).toEqual(['a', 'b']);
    expect(valueOf(restored, 'a')).toBe(120);
    expect(valueOf(restored, 'b')).toBe(99.5);
  });

  it('gives empty for a bad shape', () => {
    const empty = targetsLogic.empty(qualities);
    for (const raw of ['nonsense', 7, null, undefined, [], ['a'], {}, { options: 'a' }, { values: { a: 1 } }]) {
      expect(targetsLogic.restore(qualities, raw), JSON.stringify(raw)).toEqual(empty);
    }
  });

  it('drops unknown IDs and repeats from picks', () => {
    const restored = targetsLogic.restore(qualities, { options: ['zz', 'a', 'a', 'yy', 'b'], values: { a: 1, b: 2 } });
    expect(restored.options).toEqual(['a', 'b']);
  });

  it('drops values for IDs the exercise does not have', () => {
    const restored = targetsLogic.restore(qualities, { options: ['a'], values: { a: 100, zz: 5 } });
    expect(Object.keys(restored.values)).not.toContain('zz');
    expect(valueOf(restored, 'a')).toBe(100);
  });

  it('turns a value that is not a finite number into no value', () => {
    const restored = targetsLogic.restore(qualities, {
      options: ['a', 'b', 'c', 'd', 'e'],
      values: { a: '100', b: Number.NaN, c: Number.POSITIVE_INFINITY, d: null, e: { n: 1 } },
    });
    expect(restored.options).toEqual(['a', 'b', 'c', 'd', 'e']);
    for (const id of ['a', 'b', 'c', 'd', 'e']) expect(valueOf(restored, id), id).toBeNull();
  });

  it('keeps negative numbers and zero as values', () => {
    const restored = targetsLogic.restore(qualities, { options: ['a', 'c'], values: { a: -5, c: 0 } });
    expect(valueOf(restored, 'a')).toBe(-5);
    expect(valueOf(restored, 'c')).toBe(0);
  });

  it('keeps the picks when values is missing or not an object', () => {
    for (const values of [undefined, null, 'x', 5, [1, 2, 3]]) {
      const restored = targetsLogic.restore(qualities, { options: ['a', 'b'], values });
      expect(restored.options, String(values)).toEqual(['a', 'b']);
      expect(valueOf(restored, 'a')).toBeNull();
      expect(valueOf(restored, 'b')).toBeNull();
    }
  });

  it('cuts picks to max (5), keeping the first 5', () => {
    const restored = targetsLogic.restore(qualities, {
      options: ['f', 'e', 'd', 'c', 'b', 'a'],
      values: { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6 },
    });
    expect(restored.options).toEqual(['f', 'e', 'd', 'c', 'b']);
    expect(valueOf(restored, 'f')).toBe(6);
    expect(valueOf(restored, 'b')).toBe(2);
  });

  it('drops entries that are not strings', () => {
    expect(targetsLogic.restore(qualities, { options: [1, null, 'a', {}], values: {} }).options).toEqual(['a']);
  });

  it('does not change what it is given', () => {
    const raw = { options: ['zz', 'a', 'a'], values: { a: '1', zz: 1 } };
    targetsLogic.restore(qualities, raw);
    expect(raw).toEqual({ options: ['zz', 'a', 'a'], values: { a: '1', zz: 1 } });
  });

  it('gives back what the answer was saved as', () => {
    const restored = targetsLogic.restore(qualities, JSON.parse(JSON.stringify(good)));
    expect(restored.options).toEqual(good.options);
    for (const id of good.options) expect(valueOf(restored, id)).toBe(valueOf(good, id));
  });
});

describe('targetsLogic.reveal', () => {
  it('picks the first need right options, in file order, with each value at the middle of its range', () => {
    const answer = targetsLogic.reveal(qualities);
    expect(answer.options).toEqual(['a', 'b', 'c']);
    expect(valueOf(answer, 'a')).toBeCloseTo(175);
    expect(valueOf(answer, 'b')).toBeCloseTo(99.45);
    expect(valueOf(answer, 'c')).toBe(0);
  });

  it('passes its own check and is complete', () => {
    const answer = targetsLogic.reveal(qualities);
    expect(targetsLogic.check(qualities, answer).verdict).toBe('right');
    expect(targetsLogic.fill(qualities, answer)).toBe('complete');
  });

  it('survives a restore', () => {
    const answer = targetsLogic.reveal(qualities);
    const restored = targetsLogic.restore(qualities, JSON.parse(JSON.stringify(answer)));
    expect(targetsLogic.check(qualities, restored).verdict).toBe('right');
  });

  it('stops at max when more options are right than max allows', () => {
    const tight: ExerciseOf<'targets'> = {
      ...qualities,
      min: 3,
      max: 3,
      options: qualities.options.map((o) => (o.id === 'd' ? { ...o, correct: true } : o)),
    };
    expect(targetsLogic.reveal(tight).options).toEqual(['a', 'b', 'c']);
    expect(targetsLogic.check(tight, { options: ['b', 'c', 'd'], values: { b: 99.5, c: 0, d: 2.5 } }).verdict).toBe('right');
  });
});
