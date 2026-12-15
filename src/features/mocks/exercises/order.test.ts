import { describe, expect, it } from 'vitest';
import { checkOrder } from '@/content/puzzle-rules';
import { ABC_PUZZLE, ORDER_DISTRACTOR_EXERCISE, ORDER_EXERCISE } from '../testing/puzzle-fixture';
import { orderLogic } from './order';

// ABC_PUZZLE: blocks a, b, c. Rules: `first a`, then `before b c`.
// ORDER_DISTRACTOR_EXERCISE: blocks x, y, z, and the distractor q. Rules: `first x`, then `before y z`.
const ex = ORDER_EXERCISE;
const withDistractor = ORDER_DISTRACTOR_EXERCISE;
const placed = (...ids: string[]) => ({ placed: ids });
const messageOf = (ids: string[]) => {
  const result = checkOrder(ABC_PUZZLE, ids);
  if (result.ok) throw new Error('expected a failing order');
  return result.message;
};

describe('orderLogic.empty', () => {
  it('starts with nothing placed', () => {
    expect(orderLogic.empty(ex)).toEqual({ placed: [] });
  });
});

describe('orderLogic.fill', () => {
  it('is empty with no block placed, and complete once one block is placed', () => {
    expect(orderLogic.fill(ex, placed())).toBe('empty');
    expect(orderLogic.fill(ex, placed('b'))).toBe('complete');
    expect(orderLogic.fill(ex, placed('a', 'b', 'c'))).toBe('complete');
  });
});

describe('orderLogic.check', () => {
  it('is right for [a, b, c]', () => {
    expect(orderLogic.check(ex, placed('a', 'b', 'c')).verdict).toBe('right');
  });

  it('is wrong for [b, a, c], with one note on a carrying the rule message', () => {
    const result = orderLogic.check(ex, placed('b', 'a', 'c'));
    expect(result.verdict).toBe('wrong');
    expect(result.notes).toHaveLength(1);
    expect(result.notes[0]!.ref).toBe('a');
    expect(result.notes[0]!.ok).toBe(false);
    expect(result.notes[0]!.why).toBe(messageOf(['b', 'a', 'c']));
    expect(result.notes[0]!.why).toBe('The card says who is borrowing, so it comes first.');
  });

  it('is wrong for [a, c, b], with the note on c (the later block of the failed before rule)', () => {
    const result = orderLogic.check(ex, placed('a', 'c', 'b'));
    expect(result.verdict).toBe('wrong');
    expect(result.notes).toHaveLength(1);
    expect(result.notes[0]!.ref).toBe('c');
    expect(result.notes[0]!.ok).toBe(false);
    expect(result.notes[0]!.why).toBe('The slip shows the book, so the book is scanned before it prints.');
  });

  it('is wrong with one note for an empty order and for a missing block', () => {
    for (const ids of [[], ['a'], ['a', 'b']]) {
      const result = orderLogic.check(ex, placed(...ids));
      expect(result.verdict, ids.join()).toBe('wrong');
      expect(result.notes, ids.join()).toHaveLength(1);
      expect(result.notes[0]!.ok).toBe(false);
      expect(result.notes[0]!.why).toBe(messageOf(ids));
    }
  });

  it('is wrong when a distractor is placed, with the note on the distractor', () => {
    const result = orderLogic.check(withDistractor, placed('x', 'y', 'q', 'z'));
    expect(result.verdict).toBe('wrong');
    expect(result.notes).toHaveLength(1);
    expect(result.notes[0]!.ref).toBe('q');
    expect(result.notes[0]!.why).toBe('Only late returns pay a fee.');
  });

  it('is right without the distractor', () => {
    expect(orderLogic.check(withDistractor, placed('x', 'y', 'z')).verdict).toBe('right');
  });
});

describe('orderLogic.restore', () => {
  it('keeps a valid order', () => {
    expect(orderLogic.restore(ex, placed('c', 'a'))).toEqual(placed('c', 'a'));
    expect(orderLogic.restore(ex, placed())).toEqual(placed());
  });

  it('drops unknown block IDs, and keeps the order of the rest', () => {
    expect(orderLogic.restore(ex, placed('a', 'zz', 'c', 'old-block'))).toEqual(placed('a', 'c'));
  });

  it('drops repeated block IDs, keeping the first', () => {
    expect(orderLogic.restore(ex, placed('b', 'a', 'b', 'a', 'c'))).toEqual(placed('b', 'a', 'c'));
  });

  it('drops entries that are not strings', () => {
    expect(orderLogic.restore(ex, { placed: ['a', 1, null, {}, ['b'], 'c'] })).toEqual(placed('a', 'c'));
  });

  it('gives empty for a bad shape, and never throws', () => {
    const bad = [undefined, null, 5, 'abc', true, [], ['a'], {}, { placed: 'abc' }, { placed: null }, { placed: { a: 1 } }];
    for (const raw of bad) expect(orderLogic.restore(ex, raw)).toEqual(placed());
  });

  it('makes an order that check accepts without throwing, even for stale data', () => {
    const restored = orderLogic.restore(ex, placed('a', 'zz', 'a', 'b'));
    expect(() => orderLogic.check(ex, restored)).not.toThrow();
  });

  it('keeps a distractor ID that the puzzle still has', () => {
    expect(orderLogic.restore(withDistractor, placed('x', 'q'))).toEqual(placed('x', 'q'));
  });
});

describe('orderLogic.reveal', () => {
  it('is the puzzle answer, and passes its own check', () => {
    const revealed = orderLogic.reveal(ex);
    expect(revealed).toEqual(placed('a', 'b', 'c'));
    expect(orderLogic.check(ex, revealed).verdict).toBe('right');
    expect(orderLogic.fill(ex, revealed)).toBe('complete');
  });

  it('passes its own check when the puzzle has a distractor, and leaves the distractor out', () => {
    const revealed = orderLogic.reveal(withDistractor);
    expect(revealed).toEqual(placed('x', 'y', 'z'));
    expect(orderLogic.check(withDistractor, revealed).verdict).toBe('right');
  });

  it('is kept whole by restore, and is a copy that does not change the content', () => {
    expect(orderLogic.restore(ex, orderLogic.reveal(ex))).toEqual(orderLogic.reveal(ex));
    orderLogic.reveal(ex).placed.push('c');
    expect(ABC_PUZZLE.answer).toEqual(['a', 'b', 'c']);
  });
});
