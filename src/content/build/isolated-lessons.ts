// Test-only helper: loads lesson folders in a temporary content tree, before the real
// path.yaml, course.yaml, and unit.yaml exist. Deleted once the unit is wired in.
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { stringify } from 'yaml';
import type { ContentBundle } from '../types.ts';
import type { ContentIssue } from './issues.ts';
import { loadContent } from './load.ts';

const SKIPPED = new Set(['__pycache__', '.pytest_cache']);

export function loadIsolatedLessons(lessonDirs: readonly string[]): {
  bundle: ContentBundle | null;
  issues: ContentIssue[];
} {
  const base = mkdtempSync(join(tmpdir(), 'swk-isolated-'));
  try {
    const root = join(base, 'content');
    const unitDir = join(root, 'courses', 'data-structures', 'hash-maps');
    mkdirSync(unitDir, { recursive: true });
    const ids = lessonDirs.map((dir) => basename(dir));
    for (const dir of lessonDirs) {
      const target = join(unitDir, basename(dir));
      cpSync(dir, target, { recursive: true, filter: (source) => !SKIPPED.has(basename(source)) });
      if (!existsSync(join(target, 'figures.tsx'))) writeFileSync(join(target, 'figures.tsx'), 'export default {};\n');
    }
    const write = (file: string, value: unknown) => writeFileSync(join(root, file), stringify(value));
    write('path.yaml', { id: 'interview-ready', title: 'Interview ready', courses: ['data-structures'] });
    write('courses/data-structures/course.yaml', {
      id: 'data-structures',
      title: 'Data structures',
      summary: 'The core data structures.',
      units: ['hash-maps'],
    });
    write('courses/data-structures/hash-maps/unit.yaml', { id: 'hash-maps', title: 'Hash Maps', lessons: ids });
    return loadContent(root);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
}
