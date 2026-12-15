import { checkOrder } from '@/content/puzzle-rules';
import type { PuzzleShape } from '@/content/puzzle-rules';

// Orders are block-ID arrays. "rest" means the answer without the carried block.

/** The blocks not placed, in authored order. */
export function bankIds(puzzle: PuzzleShape, placed: readonly string[]): string[] {
  const used = new Set(placed);
  return puzzle.blocks.map((b) => b.id).filter((id) => !used.has(id));
}

export function removeId(placed: readonly string[], id: string): string[] {
  return placed.filter((p) => p !== id);
}

/** A bank block is appended, an answer block is removed. */
export function toggleTap(placed: readonly string[], id: string): string[] {
  return placed.includes(id) ? removeId(placed, id) : [...placed, id];
}

/** Puts `id` at `index` of the answer without it, clamped to 0..rest.length. */
export function moveTo(placed: readonly string[], id: string, index: number): string[] {
  const rest = removeId(placed, id);
  const at = Math.max(0, Math.min(index, rest.length));
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}

/** Drops unknown and repeated IDs (a saved order from before a content edit). */
export function sanitizePlaced(puzzle: PuzzleShape, placed: readonly string[]): string[] {
  const known = new Set(puzzle.blocks.map((b) => b.id));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of placed) {
    if (!known.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/** The blocks that must be placed: everything that is not a distractor. */
export function requiredCount(puzzle: PuzzleShape): number {
  return puzzle.blocks.filter((b) => b.distractor === undefined).length;
}

export function canCheck(puzzle: PuzzleShape, placed: readonly string[]): boolean {
  return placed.length >= requiredCount(puzzle);
}

export type PuzzleOutcome =
  | { ok: true }
  | { ok: false; reason: 'distractor' | 'missing' | 'rule'; highlight: string | null; message: string };

/** Sanitizes first, so a stale order never throws, then runs `checkOrder`. */
export function checkPlacement(puzzle: PuzzleShape, placed: readonly string[]): PuzzleOutcome {
  const result = checkOrder(puzzle, sanitizePlaced(puzzle, placed));
  if (result.ok) return { ok: true };
  return { ok: false, reason: result.reason, highlight: result.highlight, message: result.message };
}

export interface Carry {
  id: string;
  from: 'bank' | number;
  to: number | 'bank';
}

/** From the answer: the target is its own index. From the bank: the end of the answer. */
export function pickUp(placed: readonly string[], id: string): Carry {
  const index = placed.indexOf(id);
  if (index === -1) return { id, from: 'bank', to: placed.length };
  return { id, from: index, to: index };
}

export function moveCarry(carry: Carry, placed: readonly string[], dir: 'up' | 'down'): Carry {
  const restLength = removeId(placed, carry.id).length;
  if (carry.to === 'bank') {
    return dir === 'up' ? { ...carry, to: restLength } : { ...carry };
  }
  if (dir === 'up') return { ...carry, to: Math.max(0, carry.to - 1) };
  return { ...carry, to: carry.to + 1 > restLength ? 'bank' : carry.to + 1 };
}

export function dropCarry(placed: readonly string[], carry: Carry): string[] {
  if (carry.to === 'bank') return removeId(placed, carry.id);
  return moveTo(placed, carry.id, carry.to);
}

export function previewOrder(
  placed: readonly string[],
  carry: Carry,
): { answer: string[]; overBank: boolean } {
  return { answer: dropCarry(placed, carry), overBank: carry.to === 'bank' };
}
