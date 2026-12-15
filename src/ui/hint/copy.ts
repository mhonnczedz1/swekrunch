export type HintLevel = 0 | 1 | 2 | 3;

const LABELS: Record<HintLevel, string | null> = {
  0: 'Need a hint?',
  1: 'Another hint',
  2: 'Show the answer',
  3: null,
};

/** The button label for a level, or null when the answer is already shown. */
export function hintButtonLabel(level: HintLevel): string | null {
  return LABELS[level];
}
