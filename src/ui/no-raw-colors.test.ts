import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findRawColors } from './raw-colors';

const root = join(import.meta.dirname, '..', '..');

describe('findRawColors', () => {
  it.each(['#abc', '#a1b2c3', '#a1b2c3d4', 'rgb(1,2,3)', 'rgba(1,2,3,.5)', 'hsl(1 2% 3%)', 'hsla(1,2%,3%,.5)'])(
    'finds %s with its line number',
    (sample) => {
      expect(findRawColors(`a\nb: ${sample};`)).toEqual([{ line: 2, match: expect.any(String) }]);
    },
  );

  it.each(['color: var(--ink)', 'href="#main"', 'x: #12345'])('finds nothing in %s', (sample) => {
    expect(findRawColors(sample)).toEqual([]);
  });
});

describe('the tree', () => {
  function walk(dir: string): string[] {
    return readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) return walk(p);
      return /\.(ts|tsx|css)$/.test(f) ? [p] : [];
    });
  }

  it('has no color literals outside the allowed files', () => {
    const hits: string[] = [];
    for (const file of [...walk(join(root, 'src')), ...walk(join(root, 'app'))]) {
      const rel = relative(root, file);
      if (rel.startsWith('src/ui/tokens/') || rel.startsWith('src/engine/')) continue;
      if (rel === 'src/shell/theme.ts' || /\.test\.tsx?$/.test(rel)) continue;
      for (const { line, match } of findRawColors(readFileSync(file, 'utf8'))) hits.push(`${rel}:${line} ${match}`);
    }
    expect(hits).toEqual([]);
  });
});
