import { describe, expect, it } from 'vitest';
import { ABC_PUZZLE, API_EXERCISE, XYZ_PUZZLE } from '../testing/puzzle-fixture';
import { apiLogic } from './api';
import type { AnswerOf } from './types';

// Two endpoints. `create`: blocks a, b, c (rules `first a`, `before b c`).
// `read`: blocks x, y, z, and the distractor q (rules `first x`, `before y z`).
const ex = API_EXERCISE;
const ans = (create: string[], read: string[]): AnswerOf<'api'> => ({ endpoints: { create, read } });
const noteOf = (result: { notes: { ref: string; ok: boolean }[] }, ref: string) =>
  result.notes.find((note) => note.ref === ref);

describe('apiLogic.empty', () => {
  it('starts with every endpoint empty', () => {
    expect(apiLogic.empty(ex)).toEqual(ans([], []));
  });
});

describe('apiLogic.fill', () => {
  it('is empty with no block in any endpoint', () => {
    expect(apiLogic.fill(ex, ans([], []))).toBe('empty');
  });

  it('is partial when only some endpoints have a block', () => {
    expect(apiLogic.fill(ex, ans(['a'], []))).toBe('partial');
    expect(apiLogic.fill(ex, ans([], ['x', 'y']))).toBe('partial');
  });

  it('is complete when every endpoint has at least one block, even if not all blocks are placed', () => {
    expect(apiLogic.fill(ex, ans(['a'], ['z']))).toBe('complete');
    expect(apiLogic.fill(ex, ans(['a', 'b', 'c'], ['x', 'y', 'z']))).toBe('complete');
  });
});

describe('apiLogic.check', () => {
  it('is right when every endpoint passes', () => {
    expect(apiLogic.check(ex, ans(['a', 'b', 'c'], ['x', 'y', 'z'])).verdict).toBe('right');
  });

  it('is partly when one of two endpoints passes', () => {
    const first = apiLogic.check(ex, ans(['a', 'b', 'c'], ['y', 'x', 'z']));
    expect(first.verdict).toBe('partly');
    expect(noteOf(first, 'read')?.ok).toBe(false);
    expect(noteOf(first, 'create')?.ok ?? true).toBe(true);

    const second = apiLogic.check(ex, ans(['b', 'a', 'c'], ['x', 'y', 'z']));
    expect(second.verdict).toBe('partly');
    expect(noteOf(second, 'create')?.ok).toBe(false);
    expect(noteOf(second, 'read')?.ok ?? true).toBe(true);
  });

  it('is partly when one endpoint passes and the other is empty', () => {
    expect(apiLogic.check(ex, ans(['a', 'b', 'c'], [])).verdict).toBe('partly');
  });

  it('is partly when an endpoint has its distractor placed', () => {
    const result = apiLogic.check(ex, ans(['a', 'b', 'c'], ['x', 'y', 'q', 'z']));
    expect(result.verdict).toBe('partly');
    expect(noteOf(result, 'read')?.ok).toBe(false);
  });

  it('is wrong when no endpoint passes', () => {
    expect(apiLogic.check(ex, ans(['b', 'a', 'c'], ['y', 'x', 'z'])).verdict).toBe('wrong');
    expect(apiLogic.check(ex, ans([], [])).verdict).toBe('wrong');
  });
});

describe('apiLogic.restore', () => {
  it('keeps a valid answer', () => {
    expect(apiLogic.restore(ex, ans(['c', 'a'], ['z']))).toEqual(ans(['c', 'a'], ['z']));
  });

  it('drops unknown block IDs per endpoint, using each endpoint’s own puzzle', () => {
    expect(apiLogic.restore(ex, ans(['a', 'zz', 'x', 'b'], ['x', 'a', 'q', 'old'])).endpoints).toEqual({
      create: ['a', 'b'],
      read: ['x', 'q'],
    });
  });

  it('drops repeated block IDs, keeping the first', () => {
    expect(apiLogic.restore(ex, ans(['b', 'a', 'b'], ['x', 'x', 'y'])).endpoints).toEqual({
      create: ['b', 'a'],
      read: ['x', 'y'],
    });
  });

  it('drops unknown endpoints, and gives a missing endpoint an empty list', () => {
    expect(apiLogic.restore(ex, { endpoints: { create: ['a'], ghost: ['a', 'b'] } })).toEqual(ans(['a'], []));
    expect(apiLogic.restore(ex, { endpoints: { read: ['x'] } })).toEqual(ans([], ['x']));
  });

  it('treats a bad list for one endpoint as empty, and keeps the other', () => {
    for (const bad of ['abc', null, 5, { a: 1 }, undefined]) {
      expect(apiLogic.restore(ex, { endpoints: { create: bad, read: ['x'] } })).toEqual(ans([], ['x']));
    }
    expect(apiLogic.restore(ex, { endpoints: { create: ['a', 1, null, 'b'], read: [] } })).toEqual(ans(['a', 'b'], []));
  });

  it('gives empty for a bad shape, and never throws', () => {
    const bad = [undefined, null, 5, 'x', true, [], [['a']], {}, { endpoints: null }, { endpoints: [] }, { endpoints: 'create' }];
    for (const raw of bad) expect(apiLogic.restore(ex, raw)).toEqual(ans([], []));
  });

  it('makes an answer that check accepts without throwing, even for stale data', () => {
    const restored = apiLogic.restore(ex, ans(['a', 'zz', 'a', 'b'], ['x', 'a']));
    expect(() => apiLogic.check(ex, restored)).not.toThrow();
  });
});

describe('apiLogic.reveal', () => {
  it('is each endpoint’s puzzle answer, and passes its own check', () => {
    const revealed = apiLogic.reveal(ex);
    expect(revealed).toEqual(ans(ABC_PUZZLE.answer, XYZ_PUZZLE.answer));
    expect(apiLogic.check(ex, revealed).verdict).toBe('right');
    expect(apiLogic.fill(ex, revealed)).toBe('complete');
  });

  it('is kept whole by restore, and is a copy that does not change the content', () => {
    expect(apiLogic.restore(ex, apiLogic.reveal(ex))).toEqual(apiLogic.reveal(ex));
    apiLogic.reveal(ex).endpoints.create!.push('c');
    expect(ABC_PUZZLE.answer).toEqual(['a', 'b', 'c']);
  });
});
