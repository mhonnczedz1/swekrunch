const NON_ASCII = /[^\x00-\x7f]/;

/** Lowercases and removes accents one UTF-16 unit at a time, so the result has the same length as `s`. */
export function fold(s: string): string {
  if (!NON_ASCII.test(s)) return s.toLowerCase(); // ASCII lowercases unit for unit
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const lower = s[i]!.toLowerCase();
    if (lower.length !== 1) {
      out += s[i]!; // a unit whose lowercase form is longer would shift every later index
      continue;
    }
    const base = lower.normalize('NFD');
    out += base.length >= 1 && lower.charCodeAt(0) >= 0x80 ? base[0]! : lower;
  }
  return out;
}

/** The folded words of a query, without empty or repeated ones. */
export function queryTokens(q: string): string[] {
  const seen = new Set<string>();
  for (const token of fold(q).split(/\s+/)) if (token !== '') seen.add(token);
  return [...seen];
}

/** True when every token is a substring of the folded text. No tokens matches everything. */
export function matches(text: string, tokens: readonly string[]): boolean {
  if (tokens.length === 0) return true;
  const folded = fold(text);
  return tokens.every((t) => folded.includes(t));
}

/** The text cut into pieces, with the parts any token matches marked as hits. */
export function highlight(text: string, tokens: readonly string[]): { text: string; hit: boolean }[] {
  if (text === '') return [];
  const folded = fold(text);
  const hit = new Array<boolean>(text.length).fill(false);
  for (const token of tokens) {
    if (token === '') continue;
    for (let at = folded.indexOf(token); at !== -1; at = folded.indexOf(token, at + 1)) {
      for (let i = at; i < at + token.length; i++) hit[i] = true;
    }
  }
  const pieces: { text: string; hit: boolean }[] = [];
  let start = 0;
  for (let i = 1; i <= text.length; i++) {
    if (i === text.length || hit[i] !== hit[start]) {
      pieces.push({ text: text.slice(start, i), hit: hit[start]! });
      start = i;
    }
  }
  return pieces;
}
