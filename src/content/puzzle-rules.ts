// Shared puzzle rule checker. Client-safe: no runtime imports, so the Lessons feature can ship
// it to the browser and the content build can load it under plain Node.
import type { Puzzle, PuzzleBlock, PuzzleRule } from './schema/index.ts';

export type PuzzleShape = {
  blocks: readonly PuzzleBlock[];
  rules: readonly PuzzleRule[];
};

export type OrderResult =
  | { ok: true }
  | { ok: false; reason: 'distractor'; highlight: string; message: string }
  | { ok: false; reason: 'missing'; highlight: null; missing: string; message: string }
  | {
      ok: false;
      reason: 'rule';
      ruleIndex: number;
      rule: PuzzleRule;
      highlight: string;
      message: string;
    };

/** The block IDs a rule names, in the order the rule lists them. */
function namedBlocks(rule: PuzzleRule): string[] {
  switch (rule.type) {
    case 'first':
    case 'last':
      return [rule.block];
    case 'before':
    case 'adjacent':
      return [rule.a, rule.b];
    case 'indent':
      return [rule.block, rule.parent];
  }
}

/** The block a failed rule highlights: `block` for first, last, and indent; `b` otherwise. */
function highlightOf(rule: PuzzleRule): string {
  switch (rule.type) {
    case 'before':
    case 'adjacent':
      return rule.b;
    default:
      return rule.block;
  }
}

function holds(
  rule: PuzzleRule,
  placed: readonly string[],
  position: ReadonlyMap<string, number>,
  indentOf: ReadonlyMap<string, number>,
): boolean {
  const at = (id: string): number => {
    const index = position.get(id);
    if (index === undefined) {
      throw new Error(`Rule names block "${id}", which is not in the placed order.`);
    }
    return index;
  };
  switch (rule.type) {
    case 'first':
      return at(rule.block) === 0;
    case 'last':
      return at(rule.block) === placed.length - 1;
    case 'before':
      return at(rule.a) < at(rule.b);
    case 'adjacent':
      return at(rule.b) === at(rule.a) + 1;
    case 'indent': {
      const from = at(rule.parent);
      const to = at(rule.block);
      if (to <= from) return false;
      const parentIndent = indentOf.get(rule.parent) ?? 0;
      for (let i = from + 1; i <= to; i++) {
        if ((indentOf.get(placed[i]!) ?? 0) <= parentIndent) return false;
      }
      return true;
    }
  }
}

/**
 * Decides whether the learner's order passes. The first failure decides:
 * a placed distractor, then a missing block, then the first broken rule.
 *
 * Contract: expects a puzzle that passed `validatePuzzle`. Throws an `Error` for an unknown or
 * repeated ID in `placed`, or for a rule naming a block that isn't placed (for example an
 * unvalidated rule naming a distractor). These are caller or content bugs, not learner mistakes.
 */
export function checkOrder(puzzle: PuzzleShape, placed: readonly string[]): OrderResult {
  const byId = new Map<string, PuzzleBlock>();
  for (const block of puzzle.blocks) if (!byId.has(block.id)) byId.set(block.id, block);

  const position = new Map<string, number>();
  placed.forEach((id, index) => {
    if (!byId.has(id)) throw new Error(`Unknown block ID "${id}" in the placed order.`);
    if (position.has(id)) throw new Error(`Block ID "${id}" is placed twice.`);
    position.set(id, index);
  });

  for (const id of placed) {
    const why = byId.get(id)!.distractor;
    if (why !== undefined) return { ok: false, reason: 'distractor', highlight: id, message: why };
  }

  for (const block of puzzle.blocks) {
    if (block.distractor === undefined && !position.has(block.id)) {
      return {
        ok: false,
        reason: 'missing',
        highlight: null,
        missing: block.id,
        message: `Something's missing: "${block.text}".`,
      };
    }
  }

  const indentOf = new Map<string, number>();
  for (const [id, block] of byId) indentOf.set(id, block.indent);

  for (let ruleIndex = 0; ruleIndex < puzzle.rules.length; ruleIndex++) {
    const rule = puzzle.rules[ruleIndex]!;
    if (!holds(rule, placed, position, indentOf)) {
      return {
        ok: false,
        reason: 'rule',
        ruleIndex,
        rule,
        highlight: highlightOf(rule),
        message: rule.why,
      };
    }
  }
  return { ok: true };
}

/**
 * Authoring-time check the content build runs on every puzzle. Returns plain messages
 * (rules numbered from 1), or [] when valid. Never throws on bad authored data: the answer
 * and reverse checks only run when the blocks, rules, and answer are structurally sound.
 *
 * Contract: expects a puzzle that already passed `PuzzleSchema` (the loader runs Zod first).
 * Schema-invalid input (an unknown rule type, a missing `rules` array) is outside the contract
 * and may throw.
 */
export function validatePuzzle(puzzle: Puzzle): string[] {
  const messages: string[] = [];
  const { blocks, rules, answer } = puzzle;

  const byId = new Map<string, PuzzleBlock>();
  const reported = new Set<string>();
  let duplicateIds = false;
  for (const block of blocks) {
    if (byId.has(block.id)) {
      duplicateIds = true;
      if (!reported.has(block.id)) {
        reported.add(block.id);
        messages.push(`Block ID "${block.id}" is used twice.`);
      }
    } else {
      byId.set(block.id, block);
    }
  }

  let rulesSound = true;
  const named = new Set<string>();
  rules.forEach((rule, i) => {
    const n = i + 1;
    // A rule that names the same bad block twice (`before q q`) reports it once.
    for (const id of new Set(namedBlocks(rule))) {
      const block = byId.get(id);
      if (block === undefined) {
        rulesSound = false;
        messages.push(`Rule ${n} names unknown block "${id}".`);
      } else if (block.distractor !== undefined) {
        rulesSound = false;
        messages.push(
          `Rule ${n} names distractor "${id}". Rules can only name blocks that belong in the answer.`,
        );
      } else {
        named.add(id);
      }
    }
    if (rule.type === 'indent') {
      const block = byId.get(rule.block);
      const parent = byId.get(rule.parent);
      if (block && parent && block.indent <= parent.indent) {
        messages.push(`Rule ${n}: "${rule.block}" must be indented deeper than "${rule.parent}".`);
      }
    }
  });

  for (const block of byId.values()) {
    if (block.distractor === undefined && !named.has(block.id)) {
      messages.push(`Block "${block.id}" isn't named by any rule.`);
    }
  }

  let answerSound = true;
  const inAnswer = new Set<string>();
  const repeated = new Set<string>();
  for (const id of answer) {
    const block = byId.get(id);
    if (block?.distractor !== undefined) {
      answerSound = false;
      if (!inAnswer.has(id)) messages.push(`The answer includes distractor "${id}".`);
    }
    if (block === undefined) {
      answerSound = false;
      messages.push(`The answer must use every other block exactly once (unknown block "${id}").`);
    } else if (block.distractor === undefined && inAnswer.has(id) && !repeated.has(id)) {
      // A repeated distractor is already reported as a distractor, once.
      repeated.add(id);
      answerSound = false;
      messages.push(`The answer must use every other block exactly once ("${id}" is repeated).`);
    }
    inAnswer.add(id);
  }
  for (const block of byId.values()) {
    if (block.distractor === undefined && !inAnswer.has(block.id)) {
      answerSound = false;
      messages.push(`The answer must use every other block exactly once (missing "${block.id}").`);
    }
  }

  if (rulesSound && answerSound && !duplicateIds) {
    const result = checkOrder(puzzle, answer);
    if (!result.ok) {
      if (result.reason === 'rule') {
        messages.push(`The answer breaks rule ${result.ruleIndex + 1}: ${result.message}`);
      }
    } else if (checkOrder(puzzle, [...answer].reverse()).ok) {
      messages.push("The rules accept the answer in reverse, so they don't pin the order.");
    }
  }

  return messages;
}
