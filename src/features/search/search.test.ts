import { describe, expect, test } from 'vitest';
import { fold, highlight, matches, queryTokens } from './search';

describe('queryTokens', () => {
  test('folds, splits, and drops empty and repeated tokens', () => {
    expect(queryTokens('  Grow  the  ')).toEqual(['grow', 'the']);
    expect(queryTokens('   ')).toEqual([]);
    expect(queryTokens('')).toEqual([]);
    expect(queryTokens('Grow grow GROW')).toEqual(['grow']);
  });
});

describe('matches', () => {
  test('every token must be a substring of the folded text', () => {
    const text = 'More than about 3/4 full? Grow the table.';
    expect(matches(text, ['3/4', 'grow'])).toBe(true);
    expect(matches(text, ['grow', 'tree'])).toBe(false);
    expect(matches(text, [])).toBe(true);
  });
  test('odd input never throws', () => {
    for (const q of ['[', '(', 'O(n)', '\\', '.*', '$^', '?']) {
      expect(() => matches('a [b] (c) O(n)', queryTokens(q))).not.toThrow();
    }
    expect(matches('a [b] c', ['['])).toBe(true);
    expect(matches('O(n) scan', queryTokens('o(N)'))).toBe(true);
  });
  test('accents and case are ignored', () => {
    expect(matches('Café rules', ['cafe'])).toBe(true);
    expect(matches('Cafe rules', queryTokens('CAFÉ'))).toBe(true);
    expect(fold('Café').length).toBe(4);
  });
});

describe('fold', () => {
  test('keeps the length for any input', () => {
    for (const s of ['Ünï̈cödé', 'İstanbul', 'ǅ', 'x́y', '😀 A', 'ß']) expect(fold(s).length).toBe(s.length);
  });
});

describe('highlight', () => {
  test('marks merged ranges over the original text', () => {
    expect(highlight('Grow the table', ['the', 'grow'])).toEqual([
      { text: 'Grow', hit: true },
      { text: ' ', hit: false },
      { text: 'the', hit: true },
      { text: ' table', hit: false },
    ]);
  });
  test('overlapping and adjacent hits merge, and accents keep the original text', () => {
    expect(highlight('Café au lait', ['caf', 'afe'])).toEqual([
      { text: 'Café', hit: true },
      { text: ' au lait', hit: false },
    ]);
  });
  test('no tokens or no hit gives one plain piece, and empty text gives none', () => {
    expect(highlight('Grow', [])).toEqual([{ text: 'Grow', hit: false }]);
    expect(highlight('Grow', ['x'])).toEqual([{ text: 'Grow', hit: false }]);
    expect(highlight('', ['x'])).toEqual([]);
  });
});

describe('speed', () => {
  test('the median query over 1,000 rules is under 10 ms', () => {
    const words = ['grow', 'table', 'hash', 'resize', 'load', 'factor', 'bucket', 'probe', 'chain', 'key'];
    const texts = Array.from({ length: 1000 }, (_, i) =>
      Array.from({ length: 12 }, (_, j) => words[(i * 7 + j * 3) % words.length]!).join(' '),
    );
    const times: number[] = [];
    for (let q = 0; q < 50; q++) {
      const start = performance.now();
      const tokens = queryTokens(`${words[q % 10]} ${words[(q + 3) % 10]}`);
      const hits = texts.filter((t) => matches(t, tokens));
      for (const h of hits.slice(0, 50)) highlight(h, tokens);
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    expect(times[25]!).toBeLessThan(10);
  });
});
