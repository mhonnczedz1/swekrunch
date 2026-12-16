import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const FROM = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]/g;

function resolveRel(from: string, spec: string): string {
  const base = resolve(dirname(from), spec);
  for (const ext of ['.ts', '/index.ts', '.tsx', '/index.tsx']) {
    try {
      readFileSync(base + ext);
      return base + ext;
    } catch {
      // try the next candidate
    }
  }
  throw new Error(`cannot resolve ${spec} from ${from}`);
}

function walk(entry: string, seen = new Map<string, string[]>()): Map<string, string[]> {
  if (seen.has(entry)) return seen;
  const src = readFileSync(entry, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  const specs = [...src.matchAll(FROM)].map((m) => (m[1] ?? m[2])!);
  seen.set(entry, specs);
  for (const s of specs) if (s.startsWith('.')) walk(resolveRel(entry, s), seen);
  return seen;
}

describe('pure entry', () => {
  const graph = walk(resolve(__dirname, 'pure.ts'));

  it('walks the re-exported modules', () => {
    expect(graph.size).toBeGreaterThan(5);
  });

  it('imports no React, Next, CSS module, or .tsx module, directly or through re-exports', () => {
    for (const [file, specs] of graph) {
      expect(file, file).not.toMatch(/\.tsx$/);
      for (const s of specs) {
        expect(s, `${file} imports ${s}`).not.toMatch(/^(react|react-dom|next)(\/|$)/);
        expect(s, `${file} imports ${s}`).not.toMatch(/\.module\.css$/);
        expect(s, `${file} imports ${s}`).not.toMatch(/\.tsx$/);
      }
    }
  });
});
