import { describe, expect, test } from 'vitest';
import { parseInline } from '@/content/markdown';
import { inlineText } from './inline-text';

describe('inlineText', () => {
  test('flattens bold, code, and link text', () => {
    expect(inlineText('Use **mod** and `x % n`, see [docs](https://example.org)')).toBe(
      'Use mod and x % n, see docs',
    );
  });

  test('flattens italic text', () => {
    expect(inlineText('An *odd* word')).toBe('An odd word');
  });

  test('returns plain text unchanged', () => {
    expect(inlineText('Just a plain sentence.')).toBe('Just a plain sentence.');
  });

  test('returns the source unchanged when it does not parse', () => {
    const src = 'See [docs](http://example.org) now';
    expect(parseInline(src).errors.length).toBeGreaterThan(0);
    expect(inlineText(src)).toBe(src);
  });
});
