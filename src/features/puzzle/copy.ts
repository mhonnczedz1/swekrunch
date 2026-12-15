export const PUZZLE_COPY = {
  answerLabel: 'Your answer',
  bankLabel: 'Blocks',
  empty: 'Drag blocks here, or tap one to add it. Drag to reorder, or drag a block back out.',
  emptyKeys:
    'With a keyboard, press Enter on a block to pick it up, the arrow keys to move it, and Enter to drop it.',
  wrongNote: 'Your blocks stay where they are. The highlighted one is the problem.',
  wrongNoteMissing: 'Your blocks stay where they are.',
  success: 'Every rule holds. Other orders that keep the same rules pass too.',
  problem: 'Problem block',
} as const;

export function blockLabel(
  text: string,
  where: { in: 'bank' } | { in: 'answer'; position: number; count: number },
): string {
  if (where.in === 'bank') return `Add: ${text}`;
  return `Placed, ${where.position} of ${where.count}: ${text}`;
}

export type AnnounceEvent =
  | { kind: 'added'; text: string; position: number; count: number }
  | { kind: 'removed'; text: string }
  | { kind: 'picked'; text: string; target: number | 'bank'; count: number }
  | { kind: 'moved'; target: number | 'bank'; count: number }
  | { kind: 'dropped'; text: string; target: number | 'bank'; count: number }
  | { kind: 'cancelled'; text: string };

const KEYS_NOTE = 'The arrow keys move it, Enter drops it, Escape cancels.';
const OVER_BANK = 'Over the blocks.';

/** `target` is a 0-based index into the answer, spoken as a 1-based position. */
export function announce(e: AnnounceEvent): string {
  switch (e.kind) {
    case 'added':
      return `Added ${e.text}, position ${e.position} of ${e.count}.`;
    case 'removed':
      return `Removed ${e.text} from your answer.`;
    case 'picked':
      return e.target === 'bank'
        ? `Picked up ${e.text}. ${OVER_BANK} ${KEYS_NOTE}`
        : `Picked up ${e.text}. Position ${e.target + 1} of ${e.count}. ${KEYS_NOTE}`;
    case 'moved':
      return e.target === 'bank'
        ? `${OVER_BANK} Drop it to take it out of your answer.`
        : `Position ${e.target + 1} of ${e.count}.`;
    case 'dropped':
      return e.target === 'bank'
        ? `Put ${e.text} back with the blocks.`
        : `Dropped ${e.text} at position ${e.target + 1} of ${e.count}.`;
    case 'cancelled':
      return `Cancelled. ${e.text} is back where it was.`;
  }
}
