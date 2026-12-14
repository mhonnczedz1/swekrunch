// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Puzzle, PuzzleBlock, PuzzleRule } from './schema/index.ts';
import { PuzzleSchema } from './schema/index.ts';
import { checkOrder, validatePuzzle } from './puzzle-rules.ts';

const X_WHY =
  'hash(key) can be any large number, so it can point past the end of the table. You need the mod.';

const BLOCKS: PuzzleBlock[] = [
  { id: 'a', text: 'set i = hash(key) mod size(buckets)', indent: 0 },
  { id: 'b', text: 'set bucket = buckets[i]', indent: 0 },
  { id: 'c', text: 'for each entry in bucket', indent: 0 },
  { id: 'd', text: 'if entry.key == key: set entry.value = value, return', indent: 1 },
  { id: 'e', text: 'append (key, value) to bucket', indent: 0 },
  { id: 'g', text: 'set count = count + 1', indent: 0 },
  { id: 'f', text: 'if count / size(buckets) > 0.75: resize()', indent: 0 },
  { id: 'x', text: 'set i = hash(key)', indent: 0, distractor: X_WHY },
];

const RULES: PuzzleRule[] = [
  { type: 'before', a: 'a', b: 'b', why: 'You need the bucket index before you can pick the bucket.' },
  { type: 'before', a: 'b', b: 'c', why: 'Pick the bucket before looping over it.' },
  { type: 'adjacent', a: 'c', b: 'd', why: 'The key check belongs inside the loop.' },
  {
    type: 'before',
    a: 'd',
    b: 'e',
    why: 'Check for an existing key before appending, or you get duplicates.',
  },
  {
    type: 'before',
    a: 'd',
    b: 'g',
    why: 'Only count a new entry after you know the key is not already there.',
  },
  { type: 'before', a: 'g', b: 'f', why: 'Update the count before checking whether to resize.' },
  {
    type: 'before',
    a: 'e',
    b: 'f',
    why: 'Append before resizing. A resize replaces the buckets, so the bucket you picked earlier is gone.',
  },
];

const ANSWER = ['a', 'b', 'c', 'd', 'e', 'g', 'f'];

const PORT: Puzzle = {
  prompt: 'Put the steps of put(key, value) in order.',
  blocks: BLOCKS,
  rules: RULES,
  answer: ANSWER,
  hints: [],
} as unknown as Puzzle;

const shape = { blocks: BLOCKS, rules: RULES };

function block(id: string, indent = 0, distractor?: string): PuzzleBlock {
  return distractor === undefined
    ? { id, text: `text ${id}`, indent }
    : { id, text: `text ${id}`, indent, distractor };
}

function puzzle(over: Partial<Puzzle>): Puzzle {
  return { ...PORT, ...over } as Puzzle;
}

describe('checkOrder on the put(key, value) puzzle', () => {
  it('passes the answer', () => {
    expect(checkOrder(shape, ANSWER)).toEqual({ ok: true });
  });

  it('passes another valid order', () => {
    expect(checkOrder(shape, ['a', 'b', 'c', 'd', 'g', 'e', 'f'])).toEqual({ ok: true });
  });

  it('fails rule 7 (before e f) and highlights f', () => {
    const result = checkOrder(shape, ['a', 'b', 'c', 'd', 'g', 'f', 'e']);
    expect(result).toMatchObject({
      ok: false,
      reason: 'rule',
      ruleIndex: 6,
      highlight: 'f',
      message: RULES[6]!.why,
    });
    expect(result).toHaveProperty('rule', RULES[6]);
  });

  it('fails a placed distractor, highlights it, and shows its text', () => {
    expect(checkOrder(shape, ['a', 'x', 'b', 'c', 'd', 'e', 'g', 'f'])).toEqual({
      ok: false,
      reason: 'distractor',
      highlight: 'x',
      message: X_WHY,
    });
  });

  it('reports the distractor even when a rule is also broken', () => {
    expect(checkOrder(shape, ['b', 'a', 'x', 'c', 'd', 'e', 'g', 'f'])).toMatchObject({
      reason: 'distractor',
      highlight: 'x',
    });
  });

  it('reports the first placed distractor when several are placed', () => {
    const blocks = [...BLOCKS, block('y', 0, 'second distractor')];
    expect(
      checkOrder({ blocks, rules: RULES }, ['a', 'y', 'x', 'b', 'c', 'd', 'e', 'g', 'f']),
    ).toMatchObject({ reason: 'distractor', highlight: 'y', message: 'second distractor' });
  });

  it('fails as missing when g is left out', () => {
    expect(checkOrder(shape, ['a', 'b', 'c', 'd', 'e', 'f'])).toEqual({
      ok: false,
      reason: 'missing',
      highlight: null,
      missing: 'g',
      message: 'Something\'s missing: "set count = count + 1".',
    });
  });

  it('reports the first missing block in blocks order', () => {
    expect(checkOrder(shape, ['a', 'b', 'c', 'd', 'e'])).toMatchObject({
      reason: 'missing',
      missing: 'g',
    });
  });

  it('reports missing before any rule when nothing is placed', () => {
    expect(checkOrder(shape, [])).toMatchObject({ reason: 'missing', missing: 'a' });
  });

  it('fails rule 1 and highlights b', () => {
    expect(checkOrder(shape, ['b', 'a', 'c', 'd', 'e', 'g', 'f'])).toMatchObject({
      reason: 'rule',
      ruleIndex: 0,
      highlight: 'b',
      message: RULES[0]!.why,
    });
  });

  it('lets the first broken rule decide (rules 3 and 5 broken, rule 3 wins)', () => {
    expect(checkOrder(shape, ['a', 'b', 'c', 'g', 'd', 'e', 'f'])).toMatchObject({
      reason: 'rule',
      ruleIndex: 2,
      highlight: 'd',
      message: RULES[2]!.why,
    });
  });

  it('throws for an unknown ID', () => {
    expect(() => checkOrder(shape, ['a', 'q'])).toThrow(/q/);
  });

  it('throws for a repeated ID', () => {
    expect(() => checkOrder(shape, ['a', 'a'])).toThrow(/a/);
  });

  it('throws when a rule names a block that is not placed', () => {
    const rules = [{ type: 'before', a: 'a', b: 'x', why: 'w' } as const];
    expect(() => checkOrder({ blocks: BLOCKS, rules }, ['a', 'b', 'c', 'd', 'e', 'g', 'f'])).toThrow(
      /"x"/,
    );
  });
});

describe('checkOrder rule types', () => {
  const blocks = [block('a'), block('b'), block('c')];

  it('first', () => {
    const p = { blocks, rules: [{ type: 'first', block: 'a', why: 'a goes first' } as const] };
    expect(checkOrder(p, ['a', 'b', 'c'])).toEqual({ ok: true });
    expect(checkOrder(p, ['b', 'a', 'c'])).toMatchObject({
      reason: 'rule',
      ruleIndex: 0,
      highlight: 'a',
      message: 'a goes first',
    });
  });

  it('last', () => {
    const p = { blocks, rules: [{ type: 'last', block: 'c', why: 'c goes last' } as const] };
    expect(checkOrder(p, ['a', 'b', 'c'])).toEqual({ ok: true });
    expect(checkOrder(p, ['a', 'c', 'b'])).toMatchObject({
      reason: 'rule',
      highlight: 'c',
      message: 'c goes last',
    });
  });

  it('adjacent means b directly after a', () => {
    const p = { blocks, rules: [{ type: 'adjacent', a: 'a', b: 'b', why: 'together' } as const] };
    expect(checkOrder(p, ['a', 'b', 'c'])).toEqual({ ok: true });
    expect(checkOrder(p, ['c', 'a', 'b'])).toEqual({ ok: true });
    expect(checkOrder(p, ['a', 'c', 'b'])).toMatchObject({ reason: 'rule', highlight: 'b' });
    expect(checkOrder(p, ['b', 'a', 'c'])).toMatchObject({ reason: 'rule', highlight: 'b' });
  });

  describe('indent', () => {
    const iblocks = [block('p', 0), block('q', 1), block('r', 0)];
    const p = {
      blocks: iblocks,
      rules: [{ type: 'indent', block: 'q', parent: 'p', why: 'q belongs inside p' } as const],
    };

    it('passes when q follows p with only deeper blocks between', () => {
      expect(checkOrder(p, ['p', 'q', 'r'])).toEqual({ ok: true });
      expect(checkOrder(p, ['r', 'p', 'q'])).toEqual({ ok: true });
    });

    it('fails when a block at the parent depth sits between them', () => {
      expect(checkOrder(p, ['p', 'r', 'q'])).toMatchObject({
        reason: 'rule',
        highlight: 'q',
        message: 'q belongs inside p',
      });
    });

    it('fails when q comes before its parent', () => {
      expect(checkOrder(p, ['q', 'p', 'r'])).toMatchObject({ reason: 'rule', highlight: 'q' });
    });

    it('allows deeper blocks between parent and block', () => {
      const deep = {
        blocks: [block('p', 0), block('m', 2), block('q', 1)],
        rules: p.rules,
      };
      expect(checkOrder(deep, ['p', 'm', 'q'])).toEqual({ ok: true });
    });
  });
});

describe('validatePuzzle', () => {
  const REVERSE = "The rules accept the answer in reverse, so they don't pin the order.";
  const ALL_ONCE = 'The answer must use every other block exactly once';

  it('returns [] for the port fixture', () => {
    expect(validatePuzzle(PORT)).toEqual([]);
  });

  it('flags a block ID used twice', () => {
    expect(validatePuzzle(puzzle({ blocks: [...BLOCKS, block('a')] }))).toEqual([
      'Block ID "a" is used twice.',
    ]);
  });

  it('flags a rule naming an unknown block', () => {
    const rules = [...RULES];
    rules[2] = { type: 'adjacent', a: 'c', b: 'q', why: 'w' };
    expect(validatePuzzle(puzzle({ rules }))).toEqual(['Rule 3 names unknown block "q".']);
  });

  it('flags a rule naming a distractor', () => {
    const rules = [...RULES];
    rules[2] = { type: 'adjacent', a: 'c', b: 'x', why: 'w' };
    expect(validatePuzzle(puzzle({ rules }))).toEqual([
      'Rule 3 names distractor "x". Rules can only name blocks that belong in the answer.',
    ]);
  });

  it('flags an indent rule whose block is not deeper than its parent', () => {
    const rules = [...RULES, { type: 'indent', block: 'c', parent: 'd', why: 'w' } as PuzzleRule];
    // The answer also breaks that rule, so two messages are expected.
    expect(validatePuzzle(puzzle({ rules }))).toEqual([
      'Rule 8: "c" must be indented deeper than "d".',
      'The answer breaks rule 8: w',
    ]);
  });

  it('flags a block no rule names', () => {
    const rules = RULES.filter((r) => !(r.type === 'before' && (r.a === 'e' || r.b === 'e')));
    expect(validatePuzzle(puzzle({ rules }))).toEqual(['Block "e" isn\'t named by any rule.']);
  });

  it('does not flag distractors as unnamed', () => {
    expect(validatePuzzle(PORT)).toEqual([]);
  });

  it('flags a distractor in the answer', () => {
    const answer = ['a', 'x', 'b', 'c', 'd', 'e', 'g', 'f'];
    expect(validatePuzzle(puzzle({ answer }))).toEqual(['The answer includes distractor "x".']);
  });

  it('flags a block missing from the answer', () => {
    const answer = ['a', 'b', 'c', 'd', 'e', 'f'];
    expect(validatePuzzle(puzzle({ answer }))).toEqual([`${ALL_ONCE} (missing "g").`]);
  });

  it('flags a repeated block in the answer', () => {
    const answer = ['a', 'b', 'c', 'd', 'e', 'g', 'f', 'f'];
    expect(validatePuzzle(puzzle({ answer }))).toEqual([`${ALL_ONCE} ("f" is repeated).`]);
  });

  it('flags an unknown block in the answer', () => {
    const answer = ['a', 'b', 'c', 'd', 'e', 'g', 'f', 'q'];
    expect(validatePuzzle(puzzle({ answer }))).toEqual([`${ALL_ONCE} (unknown block "q").`]);
  });

  it('flags an answer that breaks a rule, without the reverse message', () => {
    const answer = ['b', 'a', 'c', 'd', 'e', 'g', 'f'];
    expect(validatePuzzle(puzzle({ answer }))).toEqual([
      `The answer breaks rule 1: ${RULES[0]!.why}`,
    ]);
  });

  it('flags rules that accept the answer in reverse', () => {
    const blocks = [block('a'), block('x', 0, 'Not needed.')];
    const rules: PuzzleRule[] = [{ type: 'first', block: 'a', why: 'w' }];
    expect(validatePuzzle(puzzle({ blocks, rules, answer: ['a'] }))).toEqual([REVERSE]);
  });

  it('never throws on bad authored data and skips order checks it cannot run', () => {
    const bad = puzzle({
      blocks: [...BLOCKS, block('a')],
      rules: [...RULES, { type: 'before', a: 'zz', b: 'a', why: 'w' } as PuzzleRule],
      answer: ['a', 'x', 'zz', 'a'],
    });
    expect(() => validatePuzzle(bad)).not.toThrow();
    expect(validatePuzzle(bad)).toEqual([
      'Block ID "a" is used twice.',
      'Rule 8 names unknown block "zz".',
      'The answer includes distractor "x".',
      `${ALL_ONCE} (unknown block "zz").`,
      `${ALL_ONCE} ("a" is repeated).`,
      ...['b', 'c', 'd', 'e', 'g', 'f'].map((id) => `${ALL_ONCE} (missing "${id}").`),
    ]);
  });
  it('reports a distractor listed twice in the answer once', () => {
    const answer = ['a', 'x', 'b', 'c', 'd', 'x', 'e', 'g', 'f'];
    expect(validatePuzzle(puzzle({ answer }))).toEqual(['The answer includes distractor "x".']);
  });

  it('reports a rule naming the same bad block twice once', () => {
    const unknown = [...RULES, { type: 'before', a: 'q', b: 'q', why: 'w' } as PuzzleRule];
    expect(validatePuzzle(puzzle({ rules: unknown }))).toEqual(['Rule 8 names unknown block "q".']);
    const distractor = [...RULES, { type: 'before', a: 'x', b: 'x', why: 'w' } as PuzzleRule];
    expect(validatePuzzle(puzzle({ rules: distractor }))).toEqual([
      'Rule 8 names distractor "x". Rules can only name blocks that belong in the answer.',
    ]);
  });

  it('is only defined for puzzles that already passed PuzzleSchema', () => {
    // The loader runs Zod first, so validatePuzzle is never called on schema-invalid input
    // (an unknown rule type, a missing rules array). Such input is outside its contract.
    const bad = { prompt: 'p', blocks: BLOCKS, answer: ANSWER, hints: [] };
    expect(PuzzleSchema.safeParse(bad).success).toBe(false);
    const unknownRule = { ...bad, rules: [{ type: 'sideways', a: 'a', b: 'b', why: 'w' }] };
    expect(PuzzleSchema.safeParse(unknownRule).success).toBe(false);
  });
});
