// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { validatePuzzle } from '@/content/puzzle-rules';
import { PuzzleSchema } from '@/content/schema';
import {
  bankIds,
  canCheck,
  checkPlacement,
  dropCarry,
  moveCarry,
  moveTo,
  pickUp,
  previewOrder,
  removeId,
  requiredCount,
  sanitizePlaced,
  toggleTap,
} from './model';
import type { Carry } from './model';
import { PSEUDO_KEYWORDS, pseudoTokens } from './pseudo';
import { PUZZLE_COPY, announce, blockLabel } from './copy';
import { REFERENCE_PUZZLE } from './testing/reference-puzzle';

const REF = REFERENCE_PUZZLE;
const X_WHY =
  'hash(key) can be any large number, so it can point past the end of the table. You need the mod.';
const RULE_7_WHY =
  'Append before resizing. A resize replaces the buckets, so the bucket you picked earlier is gone.';

describe('REFERENCE_PUZZLE', () => {
  test('passes the schema and validatePuzzle', () => {
    expect(() => PuzzleSchema.parse(REF)).not.toThrow();
    expect(validatePuzzle(REF)).toEqual([]);
  });

  test('has the mockup blocks in bank order, with d indented and x as the distractor', () => {
    expect(REF.blocks.map((b) => b.id)).toEqual(['e', 'x', 'c', 'g', 'a', 'f', 'd', 'b']);
    expect(REF.blocks.find((b) => b.id === 'd')?.indent).toBe(1);
    expect(REF.blocks.filter((b) => b.id !== 'd').every((b) => b.indent === 0)).toBe(true);
    expect(REF.blocks.find((b) => b.id === 'x')?.distractor).toBe(X_WHY);
    expect(REF.answer).toEqual(['a', 'b', 'c', 'd', 'e', 'g', 'f']);
  });

  test('has the 7 rules in order, ending with append before resize', () => {
    expect(REF.rules).toHaveLength(7);
    expect(REF.rules.map((r) => r.type)).toEqual([
      'before',
      'before',
      'adjacent',
      'before',
      'before',
      'before',
      'before',
    ]);
    expect(REF.rules[6]).toMatchObject({ type: 'before', a: 'e', b: 'f', why: RULE_7_WHY });
    expect(REF.hints).toHaveLength(2);
    expect(REF.prompt).toBe('Put the pieces of put(key, value) in order');
  });
});

describe('bankIds', () => {
  test('is the authored order when nothing is placed', () => {
    expect(bankIds(REF, [])).toEqual(['e', 'x', 'c', 'g', 'a', 'f', 'd', 'b']);
  });

  test('leaves out placed blocks and keeps the authored order', () => {
    expect(bankIds(REF, ['a', 'x'])).toEqual(['e', 'c', 'g', 'f', 'd', 'b']);
  });

  test('ignores a placed ID that is not a block', () => {
    expect(bankIds(REF, ['zz'])).toEqual(['e', 'x', 'c', 'g', 'a', 'f', 'd', 'b']);
  });
});

describe('toggleTap', () => {
  test('appends a bank block', () => {
    expect(toggleTap([], 'a')).toEqual(['a']);
    expect(toggleTap(['a'], 'b')).toEqual(['a', 'b']);
  });

  test('removes an answer block', () => {
    expect(toggleTap(['a', 'b'], 'a')).toEqual(['b']);
  });

  test('does not change its input', () => {
    const placed = ['a', 'b'];
    toggleTap(placed, 'a');
    toggleTap(placed, 'c');
    expect(placed).toEqual(['a', 'b']);
  });
});

describe('moveTo and removeId', () => {
  test('moves an answer block to the front', () => {
    expect(moveTo(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
  });

  test('indexes into the answer without the moved block', () => {
    expect(moveTo(['a', 'b'], 'a', 1)).toEqual(['b', 'a']);
    expect(moveTo(['a', 'b', 'c'], 'a', 2)).toEqual(['b', 'c', 'a']);
  });

  test('inserts a bank block, and clamps a too-large index to the end', () => {
    expect(moveTo(['a'], 'e', 9)).toEqual(['a', 'e']);
    expect(moveTo(['a', 'b'], 'e', 1)).toEqual(['a', 'e', 'b']);
  });

  test('clamps a negative index to the start', () => {
    expect(moveTo(['a', 'b'], 'b', -3)).toEqual(['b', 'a']);
  });

  test('removeId takes the block out and leaves the rest in order', () => {
    expect(removeId(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
    expect(removeId(['a'], 'zz')).toEqual(['a']);
  });
});

describe('keyboard carry', () => {
  test('pickUp from the answer targets its own index', () => {
    expect(pickUp(['a', 'b', 'c'], 'b')).toEqual({ id: 'b', from: 1, to: 1 });
  });

  test('pickUp from the bank targets the end of the answer', () => {
    expect(pickUp(['a'], 'e')).toEqual({ id: 'e', from: 'bank', to: 1 });
  });

  test('moveCarry up at the top stays at 0', () => {
    expect(moveCarry({ id: 'a', from: 0, to: 0 }, ['a', 'b', 'c'], 'up')).toEqual({
      id: 'a',
      from: 0,
      to: 0,
    });
  });

  test('moveCarry moves one slot at a time', () => {
    const placed = ['a', 'b', 'c'];
    expect(moveCarry({ id: 'b', from: 1, to: 1 }, placed, 'up').to).toBe(0);
    expect(moveCarry({ id: 'b', from: 1, to: 1 }, placed, 'down').to).toBe(2);
  });

  test('moveCarry down from the last slot goes over the bank', () => {
    // The rest is ['a', 'b'], so the last slot is 2.
    expect(moveCarry({ id: 'c', from: 2, to: 2 }, ['a', 'b', 'c'], 'down')).toEqual({
      id: 'c',
      from: 2,
      to: 'bank',
    });
  });

  test('moveCarry up from the bank returns to the last slot, and down stays over the bank', () => {
    const carry: Carry = { id: 'c', from: 2, to: 'bank' };
    expect(moveCarry(carry, ['a', 'b', 'c'], 'up').to).toBe(2);
    expect(moveCarry(carry, ['a', 'b', 'c'], 'down').to).toBe('bank');
  });

  test('dropCarry over the bank takes the block out of the answer', () => {
    expect(dropCarry(['a', 'b', 'c'], { id: 'b', from: 1, to: 'bank' })).toEqual(['a', 'c']);
  });

  test('dropCarry over a slot moves the block there', () => {
    expect(dropCarry(['a', 'b', 'c'], { id: 'b', from: 1, to: 0 })).toEqual(['b', 'a', 'c']);
    expect(dropCarry(['a', 'b', 'c'], { id: 'b', from: 1, to: 2 })).toEqual(['a', 'c', 'b']);
  });

  test('dropCarry puts a carried bank block into the answer', () => {
    expect(dropCarry(['a'], { id: 'e', from: 'bank', to: 1 })).toEqual(['a', 'e']);
    expect(dropCarry(['a', 'b'], { id: 'e', from: 'bank', to: 0 })).toEqual(['e', 'a', 'b']);
  });

  test('dropCarry leaves the order alone when a bank block is dropped over the bank', () => {
    expect(dropCarry(['a', 'b'], { id: 'e', from: 'bank', to: 'bank' })).toEqual(['a', 'b']);
  });

  test('picking up and dropping at once changes nothing', () => {
    const placed = ['a', 'b', 'c'];
    expect(dropCarry(placed, pickUp(placed, 'b'))).toEqual(placed);
  });

  test('previewOrder shows the carried block at its target', () => {
    expect(previewOrder(['a', 'b', 'c'], { id: 'c', from: 2, to: 0 })).toEqual({
      answer: ['c', 'a', 'b'],
      overBank: false,
    });
  });

  test('previewOrder over the bank leaves the block out of the answer', () => {
    expect(previewOrder(['a', 'b', 'c'], { id: 'b', from: 1, to: 'bank' })).toEqual({
      answer: ['a', 'c'],
      overBank: true,
    });
  });

  test('none of the carry functions change their input', () => {
    const placed = ['a', 'b', 'c'];
    const carry: Carry = { id: 'b', from: 1, to: 0 };
    moveCarry(carry, placed, 'down');
    dropCarry(placed, carry);
    previewOrder(placed, carry);
    expect(placed).toEqual(['a', 'b', 'c']);
    expect(carry).toEqual({ id: 'b', from: 1, to: 0 });
  });
});

describe('sanitizePlaced', () => {
  test('drops unknown and repeated IDs, keeping the first of a repeat', () => {
    expect(sanitizePlaced(REF, ['a', 'zz', 'a', 'b'])).toEqual(['a', 'b']);
  });

  test('keeps a clean order as it is', () => {
    expect(sanitizePlaced(REF, ['b', 'a'])).toEqual(['b', 'a']);
    expect(sanitizePlaced(REF, [])).toEqual([]);
  });
});

describe('checkPlacement', () => {
  test('passes the stored answer', () => {
    expect(checkPlacement(REF, ['a', 'b', 'c', 'd', 'e', 'g', 'f'])).toEqual({ ok: true });
  });

  test('passes a valid order other than the stored answer', () => {
    expect(checkPlacement(REF, ['a', 'b', 'c', 'd', 'g', 'e', 'f'])).toEqual({ ok: true });
  });

  test('fails append after resize on f, with rule 7 explaining', () => {
    expect(checkPlacement(REF, ['a', 'b', 'c', 'd', 'g', 'f', 'e'])).toMatchObject({
      ok: false,
      reason: 'rule',
      highlight: 'f',
      message: RULE_7_WHY,
    });
  });

  test('highlights the first broken rule', () => {
    expect(checkPlacement(REF, ['b', 'a', 'c', 'd', 'e', 'g', 'f'])).toMatchObject({
      ok: false,
      reason: 'rule',
      highlight: 'b',
      message: 'You need the bucket index before you can pick the bucket.',
    });
  });

  test('a placed distractor always fails, naming it and saying why', () => {
    const orders = [
      ['a', 'b', 'c', 'd', 'e', 'g', 'f', 'x'],
      ['x', 'a', 'b', 'c', 'd', 'e', 'g', 'f'],
      ['a', 'b', 'c', 'x', 'd', 'e', 'g', 'f'],
      ['x'],
    ];
    for (const order of orders) {
      expect(checkPlacement(REF, order)).toMatchObject({
        ok: false,
        reason: 'distractor',
        highlight: 'x',
        message: X_WHY,
      });
    }
  });

  test('a missing block fails with no highlight and a message that starts Something is missing', () => {
    const outcome = checkPlacement(REF, ['a', 'b', 'c', 'd', 'e', 'g']);
    expect(outcome).toMatchObject({ ok: false, reason: 'missing', highlight: null });
    if (!outcome.ok) expect(outcome.message).toMatch(/^Something's missing/);
  });

  test('an empty answer is missing, not an error', () => {
    expect(checkPlacement(REF, [])).toMatchObject({ ok: false, reason: 'missing', highlight: null });
  });

  test('a saved order from before a content edit never throws', () => {
    expect(() => checkPlacement(REF, ['a', 'zz'])).not.toThrow();
    expect(() => checkPlacement(REF, ['a', 'a', 'b', 'gone', 'b'])).not.toThrow();
    expect(checkPlacement(REF, ['a', 'zz'])).toMatchObject({ ok: false, reason: 'missing' });
  });

  test('a stale or repeated ID is dropped, and the rest is checked', () => {
    const stale = ['a', 'zz', 'b', 'c', 'b', 'd', 'e', 'g', 'f', 'a', 'gone'];
    expect(checkPlacement(REF, stale)).toEqual({ ok: true });
  });
});

describe('requiredCount and canCheck', () => {
  test('requiredCount counts the blocks that are not distractors', () => {
    expect(requiredCount(REF)).toBe(7);
  });

  test('canCheck needs at least that many placed', () => {
    expect(canCheck(REF, ['a', 'b', 'c', 'd', 'e', 'g'])).toBe(false);
    expect(canCheck(REF, ['a', 'b', 'c', 'd', 'e', 'g', 'f'])).toBe(true);
    expect(canCheck(REF, [])).toBe(false);
  });

  test('canCheck counts a placed distractor, and Check then fails on it', () => {
    const placed = ['a', 'b', 'c', 'd', 'e', 'g', 'x'];
    expect(canCheck(REF, placed)).toBe(true);
    expect(checkPlacement(REF, placed)).toMatchObject({ ok: false, reason: 'distractor' });
  });
});

describe('pseudoTokens', () => {
  const keywordsOf = (text: string) =>
    pseudoTokens(text)
      .filter((t) => t.kw)
      .map((t) => t.text);

  test('lists the mockup keywords', () => {
    expect([...PSEUDO_KEYWORDS].sort()).toEqual(
      ['set', 'for each', 'in', 'if', 'return', 'append', 'to', 'then', 'resize', 'function', 'else'].sort(),
    );
  });

  test('marks for each and in', () => {
    expect(keywordsOf('for each entry in bucket')).toEqual(['for each', 'in']);
  });

  test('the tokens put back together are the original text', () => {
    for (const text of [
      'for each entry in bucket',
      'if entry.key == key: set entry.value = value, return',
      'append (key, value) to bucket',
      'resize()',
      'index',
    ]) {
      expect(
        pseudoTokens(text)
          .map((t) => t.text)
          .join(''),
      ).toBe(text);
    }
  });

  test('marks whole words only', () => {
    expect(pseudoTokens('index').some((t) => t.kw)).toBe(false);
    expect(keywordsOf('setup tomato iffy returned inside')).toEqual([]);
  });

  test('marks a keyword that touches punctuation', () => {
    expect(keywordsOf('resize()')).toEqual(['resize']);
    expect(keywordsOf('if count / size(buckets) > 0.75: resize()')).toEqual(['if', 'resize']);
  });

  test('marks every keyword in a longer block', () => {
    expect(keywordsOf('if entry.key == key: set entry.value = value, return')).toEqual([
      'if',
      'set',
      'return',
    ]);
    expect(keywordsOf('append (key, value) to bucket')).toEqual(['append', 'to']);
  });
});

describe('PUZZLE_COPY', () => {
  test('has the exact lines', () => {
    expect(PUZZLE_COPY).toEqual({
      answerLabel: 'Your answer',
      bankLabel: 'Blocks',
      empty: 'Drag blocks here, or tap one to add it. Drag to reorder, or drag a block back out.',
      emptyKeys:
        'With a keyboard, press Enter on a block to pick it up, the arrow keys to move it, and Enter to drop it.',
      wrongNote: 'Your blocks stay where they are. The highlighted one is the problem.',
      wrongNoteMissing: 'Your blocks stay where they are.',
      success: 'Every rule holds. Other orders that keep the same rules pass too.',
      problem: 'Problem block',
    });
  });
});

describe('blockLabel', () => {
  test('names a bank block with Add', () => {
    expect(blockLabel('set count = count + 1', { in: 'bank' })).toBe('Add: set count = count + 1');
  });

  test('names an answer block with its position', () => {
    expect(blockLabel('set count = count + 1', { in: 'answer', position: 2, count: 7 })).toBe(
      'Placed, 2 of 7: set count = count + 1',
    );
  });
});

describe('announce', () => {
  const t = 'set bucket = buckets[i]';
  const keys = 'The arrow keys move it, Enter drops it, Escape cancels.';

  test('added', () => {
    expect(announce({ kind: 'added', text: t, position: 1, count: 1 })).toBe(
      'Added set bucket = buckets[i], position 1 of 1.',
    );
    expect(announce({ kind: 'added', text: t, position: 3, count: 4 })).toBe(
      'Added set bucket = buckets[i], position 3 of 4.',
    );
  });

  test('removed', () => {
    expect(announce({ kind: 'removed', text: t })).toBe(
      'Removed set bucket = buckets[i] from your answer.',
    );
  });

  test('picked, over a slot (the target is a 0-based index, the position is 1-based)', () => {
    expect(announce({ kind: 'picked', text: t, target: 1, count: 3 })).toBe(
      `Picked up ${t}. Position 2 of 3. ${keys}`,
    );
  });

  test('picked, over the bank', () => {
    expect(announce({ kind: 'picked', text: t, target: 'bank', count: 3 })).toBe(
      `Picked up ${t}. Over the blocks. ${keys}`,
    );
  });

  test('moved', () => {
    expect(announce({ kind: 'moved', target: 0, count: 3 })).toBe('Position 1 of 3.');
    expect(announce({ kind: 'moved', target: 2, count: 3 })).toBe('Position 3 of 3.');
    expect(announce({ kind: 'moved', target: 'bank', count: 3 })).toBe(
      'Over the blocks. Drop it to take it out of your answer.',
    );
  });

  test('dropped', () => {
    expect(announce({ kind: 'dropped', text: t, target: 0, count: 3 })).toBe(
      'Dropped set bucket = buckets[i] at position 1 of 3.',
    );
    expect(announce({ kind: 'dropped', text: t, target: 'bank', count: 3 })).toBe(
      'Put set bucket = buckets[i] back with the blocks.',
    );
  });

  test('cancelled', () => {
    expect(announce({ kind: 'cancelled', text: t })).toBe(
      'Cancelled. set bucket = buckets[i] is back where it was.',
    );
  });
});
