export type HintLevel = 0 | 1 | 2 | 3;

/** `next` only counts when it is exactly level + 1; anything else leaves the level alone. */
export function requestHint(level: HintLevel, next: 1 | 2 | 3): HintLevel {
  return next === level + 1 ? next : level;
}

export function hintsUsedOf(level: HintLevel): 0 | 1 | 2 {
  return Math.min(level, 2) as 0 | 1 | 2;
}

export function isRevealed(level: HintLevel): boolean {
  return level === 3;
}
