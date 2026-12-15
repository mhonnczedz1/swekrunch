const SUFFIX: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9 };

// Digits with optional comma groups of three, an optional decimal part, an optional exponent,
// then an optional space and a k, m, or b suffix. Linear to match: no nested quantifiers.
const NUMBER = /^(-?)(\d{1,3}(?:,\d{3})+|\d+)?(?:\.(\d+))?(?:[eE]([+-]?\d+))?(?: ?([kKmMbB]))?$/;

/** Reads what a learner typed as a number, or null when it isn't one yet. Never throws. */
export function parseNumberInput(text: string): number | null {
  const trimmed = text.trim();
  const match = NUMBER.exec(trimmed);
  if (!match) return null;
  const [, sign, whole, fraction, exponent, suffix] = match;
  if (whole === undefined && fraction === undefined) return null;
  if (whole === undefined && trimmed.includes(',')) return null;
  const digits = `${(whole ?? '').replaceAll(',', '') || '0'}${fraction !== undefined ? `.${fraction}` : ''}`;
  let value = Number(`${digits}${exponent !== undefined ? `e${exponent}` : ''}`);
  if (suffix !== undefined) value *= SUFFIX[suffix.toLowerCase()]!;
  if (!Number.isFinite(value)) return null;
  return sign === '-' ? -value : value;
}

export function withinTolerance(value: number, answer: number, tolerance: number): boolean {
  return Math.abs(value - answer) <= tolerance * Math.abs(answer) + 1e-9;
}
