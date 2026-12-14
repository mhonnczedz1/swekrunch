/** value / max, kept between 0 and 1. 0 when max is 0 or less. */
export function clampRatio(value: number, max: number): number {
  if (!(max > 0)) return 0;
  return Math.min(1, Math.max(0, value / max));
}
