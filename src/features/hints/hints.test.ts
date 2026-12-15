import { describe, expect, test } from 'vitest';
import { checkPayload } from '@/store';
import type { NewEvent } from '@/store';
import type { QuestionResponse } from '@/features/questions/types';
import { hintsUsedOf, isRevealed, requestHint } from './levels';
import type { HintLevel } from './levels';
import { checkAnswerEvent, checkRevealEvent, puzzleCheckEvent, puzzleRevealEvent } from './events';

describe('requestHint', () => {
  test('moves up one level at a time', () => {
    expect(requestHint(0, 1)).toBe(1);
    expect(requestHint(1, 2)).toBe(2);
    expect(requestHint(2, 3)).toBe(3);
  });

  test('never skips a level', () => {
    expect(requestHint(0, 3)).toBe(0);
    expect(requestHint(0, 2)).toBe(0);
    expect(requestHint(1, 3)).toBe(1);
  });

  test('never repeats a level or goes past 3', () => {
    expect(requestHint(1, 1)).toBe(1);
    expect(requestHint(2, 2)).toBe(2);
    expect(requestHint(3, 3)).toBe(3);
  });

  test('never goes back down', () => {
    expect(requestHint(3, 1)).toBe(3);
    expect(requestHint(2, 1)).toBe(2);
  });

  test('presses out of order never skip or exceed 3', () => {
    let level: HintLevel = 0;
    for (const next of [3, 2, 3, 1, 1, 2, 3, 3, 2, 1] as const) level = requestHint(level, next);
    expect(level).toBe(3);
    let slow: HintLevel = 0;
    for (const next of [2, 3, 1, 3, 2, 1] as const) {
      const before = slow;
      slow = requestHint(slow, next);
      expect(slow - before).toBeLessThanOrEqual(1);
      expect(slow).toBeLessThanOrEqual(3);
    }
  });
});

describe('hintsUsedOf and isRevealed', () => {
  test('hintsUsedOf is min(level, 2)', () => {
    expect([0, 1, 2, 3].map((level) => hintsUsedOf(level as HintLevel))).toEqual([0, 1, 2, 2]);
  });

  test('only level 3 is revealed', () => {
    expect(isRevealed(0)).toBe(false);
    expect(isRevealed(1)).toBe(false);
    expect(isRevealed(2)).toBe(false);
    expect(isRevealed(3)).toBe(true);
  });
});

describe('puzzleRevealEvent', () => {
  test('is a wrong, revealed result with the attempt after the checks so far', () => {
    const event = puzzleRevealEvent({ lesson: 'l', puzzleId: 'p', checksSoFar: 2 });
    expect(event.type).toBe('lesson.puzzle');
    expect(event.payload).toEqual({
      lesson: 'l',
      puzzleId: 'p',
      correct: false,
      attempt: 3,
      hintsUsed: 2,
      revealed: true,
    });
  });

  test('is attempt 1 when no check was pressed', () => {
    expect(puzzleRevealEvent({ lesson: 'l', puzzleId: 'p', checksSoFar: 0 }).payload.attempt).toBe(1);
  });
});

describe('puzzleCheckEvent', () => {
  test('carries the result, attempt, and hints used, and is never a reveal', () => {
    const event = puzzleCheckEvent({ lesson: 'l', puzzleId: 'p', correct: true, attempt: 2, level: 1 });
    expect(event.type).toBe('lesson.puzzle');
    expect(event.payload).toEqual({
      lesson: 'l',
      puzzleId: 'p',
      correct: true,
      attempt: 2,
      hintsUsed: 1,
      revealed: false,
    });
  });
});

describe('checkAnswerEvent', () => {
  test('is attempt 2 when it is an again attempt, with the response and hints used', () => {
    const event = checkAnswerEvent({
      lesson: 'l',
      checkId: 'c',
      correct: false,
      again: true,
      level: 1,
      response: 'b',
    });
    expect(event.type).toBe('lesson.check');
    expect(event.payload).toMatchObject({
      lesson: 'l',
      checkId: 'c',
      correct: false,
      attempt: 2,
      again: true,
      hintsUsed: 1,
      revealed: false,
      response: 'b',
    });
  });

  test('is attempt 1 on the first try', () => {
    const event = checkAnswerEvent({
      lesson: 'l',
      checkId: 'c',
      correct: true,
      again: false,
      level: 0,
      response: true,
    });
    expect(event.payload).toMatchObject({ attempt: 1, again: false, hintsUsed: 0, response: true });
  });
});

describe('checkRevealEvent', () => {
  test('is a wrong, revealed result with no response', () => {
    const event = checkRevealEvent({ lesson: 'l', checkId: 'c', again: false });
    expect(event.type).toBe('lesson.check');
    expect(event.payload).toMatchObject({
      lesson: 'l',
      checkId: 'c',
      correct: false,
      attempt: 1,
      again: false,
      hintsUsed: 2,
      revealed: true,
    });
    expect('response' in event.payload).toBe(false);
  });

  test('is attempt 2 when again', () => {
    expect(checkRevealEvent({ lesson: 'l', checkId: 'c', again: true }).payload).toMatchObject({
      attempt: 2,
      again: true,
    });
  });
});

describe('every builder passes checkPayload', () => {
  const response: QuestionResponse = { '0': '1' };
  const events: NewEvent[] = [
    puzzleCheckEvent({ lesson: 'l', puzzleId: 'p', correct: false, attempt: 1, level: 0 }),
    puzzleCheckEvent({ lesson: 'l', puzzleId: 'p', correct: true, attempt: 2, level: 2 }),
    puzzleCheckEvent({ lesson: 'l', puzzleId: 'p', correct: true, attempt: 1, level: 3 }),
    puzzleRevealEvent({ lesson: 'l', puzzleId: 'p', checksSoFar: 0 }),
    puzzleRevealEvent({ lesson: 'l', puzzleId: 'p', checksSoFar: 4 }),
    checkAnswerEvent({ lesson: 'l', checkId: 'c', correct: true, again: false, level: 0, response: 'a' }),
    checkAnswerEvent({ lesson: 'l', checkId: 'c', correct: false, again: true, level: 2, response }),
    checkAnswerEvent({ lesson: 'l', checkId: 'c', correct: false, again: false, level: 3, response: false }),
    checkRevealEvent({ lesson: 'l', checkId: 'c', again: false }),
    checkRevealEvent({ lesson: 'l', checkId: 'c', again: true }),
  ];

  test.each(events.map((event, index) => [index, event] as const))('event %i', (_index, event) => {
    expect(() => checkPayload(event.type, event.payload)).not.toThrow();
  });
});
