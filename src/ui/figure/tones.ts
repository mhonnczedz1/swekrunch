export type FigTone = 'ink' | 'muted' | 'accent' | 'ok' | 'bad';

/** Stroke and fill color for shapes. Every value is a theme custom property. */
export const SHAPE_VAR: Record<FigTone, string> = {
  ink: 'var(--ink)',
  muted: 'var(--muted)',
  accent: 'var(--accent)',
  ok: 'var(--ok)',
  bad: 'var(--bad)',
};

/** Text fill: the accent tone uses the text-safe accent. */
export const TEXT_VAR: Record<FigTone, string> = {
  ...SHAPE_VAR,
  accent: 'var(--accent-text)',
};

export const FILL_VAR = {
  card: 'var(--card)',
  soft: 'var(--soft)',
  none: 'none',
} as const;

/** Rounds to 2 decimals so float noise stays out of the markup. */
export const r2 = (n: number): number => Math.round(n * 100) / 100;
