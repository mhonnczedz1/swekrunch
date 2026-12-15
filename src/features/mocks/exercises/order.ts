import { checkOrder } from '@/content/puzzle-rules';
import type { Puzzle } from '@/content/schema';
import { isRecord } from './pick-shared';
import type { ExerciseNote, ExerciseResult, ExerciseLogic, Fill } from './types';

/** Known, new string block IDs in the order given. Never throws. */
export function restorePlaced(puzzle: Puzzle, raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const known = new Set(puzzle.blocks.map((block) => block.id));
  const out: string[] = [];
  for (const id of raw as unknown[]) {
    if (typeof id === 'string' && known.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

/** One failure note, or null when the order passes. */
export function orderNote(puzzle: Puzzle, placed: readonly string[]): ExerciseNote | null {
  const safe = restorePlaced(puzzle, placed);
  try {
    const result = checkOrder(puzzle, safe);
    if (result.ok) return null;
    return { ref: result.highlight ?? result.missing, ok: false, label: result.message, why: result.message };
  } catch {
    return { ref: '', ok: false, label: 'This order cannot be checked.', why: 'This order cannot be checked.' };
  }
}

export const placedFill = (count: number): Fill => (count === 0 ? 'empty' : 'complete');

export const orderLogic: ExerciseLogic<'order'> = {
  empty: () => ({ placed: [] }),
  restore: (ex, raw) => ({ placed: restorePlaced(ex.puzzle, isRecord(raw) ? raw.placed : undefined) }),
  fill: (_ex, answer) => placedFill(answer.placed.length),
  check(ex, answer): ExerciseResult {
    const note = orderNote(ex.puzzle, answer.placed);
    return note ? { verdict: 'wrong', notes: [note] } : { verdict: 'right', notes: [] };
  },
  reveal: (ex) => ({ placed: [...ex.puzzle.answer] }),
};
