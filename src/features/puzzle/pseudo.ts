export const PSEUDO_KEYWORDS: readonly string[] = [
  'set',
  'for each',
  'in',
  'if',
  'return',
  'append',
  'to',
  'then',
  'resize',
  'function',
  'else',
];

// Longer keywords first, so "for each" is one token.
const KEYWORD_PATTERN = new RegExp(
  `\\b(?:${[...PSEUDO_KEYWORDS].sort((a, b) => b.length - a.length).join('|')})\\b`,
  'g',
);

/** Splits text into keyword and plain runs (whole words only). Joined back, the text is unchanged. */
export function pseudoTokens(text: string): { text: string; kw: boolean }[] {
  const tokens: { text: string; kw: boolean }[] = [];
  let last = 0;
  for (const match of text.matchAll(KEYWORD_PATTERN)) {
    if (match.index > last) tokens.push({ text: text.slice(last, match.index), kw: false });
    tokens.push({ text: match[0], kw: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) tokens.push({ text: text.slice(last), kw: false });
  return tokens;
}
