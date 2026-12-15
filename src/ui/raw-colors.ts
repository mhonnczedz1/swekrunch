const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi;
const FUNC = /\b(?:rgba?|hsla?)\(/gi;

/** Finds hex and rgb/hsl color literals in source text, with 1-based line numbers. */
export function findRawColors(text: string): { line: number; match: string }[] {
  const found: { line: number; match: string }[] = [];
  text.split('\n').forEach((lineText, i) => {
    for (const re of [HEX, FUNC]) {
      for (const m of lineText.matchAll(re)) found.push({ line: i + 1, match: m[0] });
    }
  });
  return found;
}
