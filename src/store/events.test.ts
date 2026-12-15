// @vitest-environment node
import { describe, expect, expectTypeOf, test } from 'vitest';
import { checkPayload, newEventId, parseWire } from './events';
import type { AppendableType, NewEvent, PayloadOf } from './events';
import { StoreError } from './errors';

function catchError(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return undefined;
}

const validEnvelope = {
  id: newEventId(1767268800000),
  device: 'device-1',
  seq: 1,
  type: 'lesson.done',
  payload: { lesson: 'hm-1' },
  at: 1767268800000,
  day: '2026-01-01',
};

describe('checkPayload', () => {
  test('rejects a puzzle payload with hintsUsed above 2', () => {
    const error = catchError(() =>
      checkPayload('lesson.puzzle', {
        lesson: 'hm-1',
        puzzleId: 'p1',
        correct: false,
        attempt: 1,
        hintsUsed: 3,
        revealed: false,
      }),
    );
    expect(error).toBeInstanceOf(StoreError);
    expect((error as StoreError).code).toBe('invalid-event');
  });

  test('keeps extra keys', () => {
    const result = checkPayload('lesson.done', { lesson: 'hm-1', extra: 1 });
    expect(result).toMatchObject({ lesson: 'hm-1', extra: 1 });
  });

  test('rejects a payload over the byte limit', () => {
    const error = catchError(() =>
      checkPayload('story.saved', { storyId: 's1', fields: { body: 'x'.repeat(16384) } }),
    );
    expect(error).toBeInstanceOf(StoreError);
    expect((error as StoreError).code).toBe('payload-too-large');
  });

  test('measures the payload in UTF-8 bytes, not characters', () => {
    // 6000 three-byte characters are 18000 bytes but only 6000 characters.
    const error = catchError(() =>
      checkPayload('story.saved', { storyId: 's1', fields: { body: '€'.repeat(6000) } }),
    );
    expect((error as StoreError).code).toBe('payload-too-large');
  });
});

describe('parseWire', () => {
  test('accepts a valid known event', () => {
    const result = parseWire(validEnvelope);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.known).toBe(true);
  });

  test('accepts an unknown type as known: false', () => {
    const result = parseWire({ ...validEnvelope, type: 'future.thing', payload: { anything: 1 } });
    expect(result).toMatchObject({ ok: true, known: false });
  });

  test('rejects seq 0', () => {
    expect(parseWire({ ...validEnvelope, seq: 0 }).ok).toBe(false);
  });

  test('rejects a v4 UUID as id', () => {
    expect(parseWire({ ...validEnvelope, id: '3b241101-e2bb-4255-8caf-4136c566a962' }).ok).toBe(false);
  });

  test('rejects an impossible day', () => {
    expect(parseWire({ ...validEnvelope, day: '2026-02-30' }).ok).toBe(false);
  });

  test('rejects a known type with a bad payload', () => {
    expect(parseWire({ ...validEnvelope, payload: { lessonId: 'x' } }).ok).toBe(false);
  });

  test('rejects a malformed type, device, and at', () => {
    expect(parseWire({ ...validEnvelope, type: 'Bad Type' }).ok).toBe(false);
    expect(parseWire({ ...validEnvelope, device: '' }).ok).toBe(false);
    expect(parseWire({ ...validEnvelope, device: 'd'.repeat(65) }).ok).toBe(false);
    expect(parseWire({ ...validEnvelope, at: -1 }).ok).toBe(false);
    expect(parseWire({ ...validEnvelope, at: 1.5 }).ok).toBe(false);
  });

  test('rejects non-objects', () => {
    expect(parseWire(null).ok).toBe(false);
    expect(parseWire('x').ok).toBe(false);
  });
});

describe('newEventId', () => {
  test('is a v7 UUID that sorts by time', () => {
    const early = newEventId(1767268800000);
    const late = newEventId(1767268800001);
    expect(early).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
    expect(late > early).toBe(true);
  });

  test('1000 IDs made in the same millisecond are strictly ascending', () => {
    const at = 1767268900000;
    const ids = Array.from({ length: 1000 }, () => newEventId(at));
    for (let i = 1; i < ids.length; i++) expect(ids[i]! > ids[i - 1]!).toBe(true);
  });

  test('an earlier at still yields an ascending ID', () => {
    const first = newEventId(1767269000000);
    const second = newEventId(1767268000000);
    expect(second > first).toBe(true);
  });
});

describe('lesson.check hint and answer fields', () => {
  const base = { lesson: 'l', checkId: 'c', correct: true, attempt: 1, again: false };

  test('an older payload without the new fields still passes', () => {
    expect(() => checkPayload('lesson.check', base)).not.toThrow();
  });

  test('accepts hintsUsed, revealed, and a string response', () => {
    const result = checkPayload('lesson.check', { ...base, hintsUsed: 2, revealed: true, response: 'b' });
    expect(result).toMatchObject({ hintsUsed: 2, revealed: true, response: 'b' });
  });

  test('accepts a boolean response and a record response', () => {
    expect(() => checkPayload('lesson.check', { ...base, response: true })).not.toThrow();
    expect(() => checkPayload('lesson.check', { ...base, response: { '0': '1' } })).not.toThrow();
  });

  test('rejects hintsUsed above 2', () => {
    const error = catchError(() => checkPayload('lesson.check', { ...base, hintsUsed: 3 }));
    expect(error).toBeInstanceOf(StoreError);
    expect((error as StoreError).code).toBe('invalid-event');
  });

  test('rejects a numeric response', () => {
    const error = catchError(() => checkPayload('lesson.check', { ...base, response: 4 }));
    expect(error).toBeInstanceOf(StoreError);
    expect((error as StoreError).code).toBe('invalid-event');
  });

  test('the new fields are optional and typed', () => {
    expectTypeOf<PayloadOf<'lesson.check'>['hintsUsed']>().toEqualTypeOf<0 | 1 | 2 | undefined>();
    expectTypeOf<PayloadOf<'lesson.check'>['revealed']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<PayloadOf<'lesson.check'>['response']>().toEqualTypeOf<
      string | boolean | Record<string, string> | undefined
    >();
  });

  test('parseWire accepts a lesson.check event with the new fields', () => {
    const result = parseWire({
      ...validEnvelope,
      type: 'lesson.check',
      payload: { ...base, hintsUsed: 1, revealed: false, response: 'a' },
    });
    expect(result).toMatchObject({ ok: true, known: true });
  });
});

test('event types', () => {
  expectTypeOf<'reset'>().not.toExtend<AppendableType>();
  expectTypeOf({ type: 'lesson.done' as const, payload: { lesson: 'hm-1' } }).toExtend<
    NewEvent<'lesson.done'>
  >();
  expectTypeOf({ type: 'lesson.done' as const, payload: { lessonId: 'x' } }).not.toExtend<
    NewEvent<'lesson.done'>
  >();
  expectTypeOf({
    type: 'lesson.probe' as const,
    payload: { lesson: 'hm-1', probeId: 'p1', rating: 'great' as const },
  }).not.toExtend<NewEvent<'lesson.probe'>>();
  expectTypeOf({
    type: 'quiz.start' as const,
    payload: {
      quizId: 'q1',
      mode: 'daily' as const,
      scope: { kind: 'unit' as const, course: 'c1' },
      questionIds: ['a'],
    },
  }).not.toExtend<NewEvent<'quiz.start'>>();
  expectTypeOf({
    type: 'quiz.start' as const,
    payload: {
      quizId: 'q1',
      mode: 'daily' as const,
      scope: { kind: 'lesson' as const },
      questionIds: ['a'],
    },
  }).not.toExtend<NewEvent<'quiz.start'>>();
});
