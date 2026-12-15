import { describe, expect, test } from 'vitest';
import type { CheckStep, Question } from '@/content/schema';
import { answerOf, grade, isComplete } from './grade';
import { hashSeed, seededOrder } from './shuffle';

const choice: Question = {
  format: 'choice',
  question: 'Pick one',
  options: [
    { id: 'a', text: 'A', why: 'why a' },
    { id: 'b', text: 'B', why: 'why b' },
    { id: 'c', text: 'C', why: 'why c' },
  ],
  answer: 'b',
};
const tf: Question = { format: 'truefalse', question: 'Is it?', answer: false, why: 'because' };
const match: Question = {
  format: 'match',
  question: 'Match',
  pairs: [
    { left: 'L0', right: 'R0' },
    { left: 'L1', right: 'R1' },
    { left: 'L2', right: 'R2' },
  ],
  why: 'pairs',
};

describe('seededOrder', () => {
  test('is stable and a permutation', () => {
    const a = seededOrder(4, 'q:1');
    expect(seededOrder(4, 'q:1')).toEqual(a);
    expect([...a].sort()).toEqual([0, 1, 2, 3]);
  });
  test('differs across seeds', () => {
    const orders = ['a:1', 'b:1', 'c:1'].map((s) => seededOrder(6, s).join());
    expect(new Set(orders).size).toBeGreaterThan(1);
  });
  test('hashSeed is a 32-bit unsigned int', () => {
    expect(hashSeed('a')).toBe(0xe40c292c);
    expect(hashSeed('')).toBe(0x811c9dc5);
  });
});

describe('grade', () => {
  test('choice right and wrong use the picked option why', () => {
    expect(grade(choice, 'b')).toEqual({ correct: true, why: 'why b', wrongPairs: [] });
    expect(grade(choice, 'c')).toEqual({ correct: false, why: 'why c', wrongPairs: [] });
  });
  test('true or false', () => {
    expect(grade(tf, false)).toEqual({ correct: true, why: 'because', wrongPairs: [] });
    expect(grade(tf, true).correct).toBe(false);
  });
  test('match reports wrong pairs', () => {
    expect(grade(match, { '0': '0', '1': '1', '2': '2' }).correct).toBe(true);
    const g = grade(match, { '0': '0', '1': '2', '2': '1' });
    expect(g.correct).toBe(false);
    expect(g.wrongPairs).toEqual([1, 2]);
    expect(grade(match, { '0': '0', '1': '1', '2': '0' }).wrongPairs).toEqual([2]);
    expect(g.why).toBe('pairs');
  });
  test('works on a check step', () => {
    const step = { ...tf, id: 'x', kind: 'check' } as unknown as CheckStep;
    expect(grade(step, false).correct).toBe(true);
  });
});

describe('isComplete and answerOf', () => {
  test('partial match is incomplete', () => {
    expect(isComplete(match, { '0': '0', '1': '1' })).toBe(false);
    expect(isComplete(match, { '0': '0', '1': '1', '2': '2' })).toBe(true);
    expect(isComplete(match, null)).toBe(false);
  });
  test('choice and true or false', () => {
    expect(isComplete(choice, null)).toBe(false);
    expect(isComplete(choice, 'a')).toBe(true);
    expect(isComplete(tf, false)).toBe(true);
    expect(isComplete(tf, null)).toBe(false);
  });
  test('answerOf', () => {
    expect(answerOf(match)).toEqual({ '0': '0', '1': '1', '2': '2' });
    expect(answerOf(choice)).toBe('b');
    expect(answerOf(tf)).toBe(false);
  });
});
