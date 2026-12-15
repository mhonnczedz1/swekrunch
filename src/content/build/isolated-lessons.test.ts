// @vitest-environment node
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stringify } from 'yaml';
import { afterAll, describe, expect, it } from 'vitest';
import { EXAMPLE_FIXTURE_FILES, lessonFixture, removeFixtureTrees } from './fixture-tree.ts';
import { loadIsolatedLessons } from './isolated-lessons.ts';

afterAll(removeFixtureTrees);

/** A lesson folder (lesson.yaml and the six example files, no figures.tsx) in a temp folder. */
function lessonFolder(id: string, prefix: string): string {
  const dir = join(mkdtempSync(join(tmpdir(), 'swk-iso-src-')), id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'lesson.yaml'), stringify(lessonFixture(id, prefix)));
  for (const [name, text] of Object.entries(EXAMPLE_FIXTURE_FILES)) {
    mkdirSync(join(dir, name, '..'), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  mkdirSync(join(dir, 'examples', 'python', '__pycache__'), { recursive: true });
  return dir;
}

describe('loadIsolatedLessons', () => {
  it('loads one lesson with a stub figures.tsx and no errors', () => {
    const { bundle, issues } = loadIsolatedLessons([lessonFolder('l1', 'aa')]);
    expect(issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(bundle?.lessons.map((l) => l.id)).toEqual(['l1']);
    expect(bundle?.units[0]?.id).toBe('hash-maps');
    expect(bundle?.lessonsWithFigures).toEqual(['l1']);
  });

  it('loads two lessons in the order given, and catches a shared question ID', () => {
    const two = loadIsolatedLessons([lessonFolder('l2', 'aa'), lessonFolder('l1', 'bb')]);
    expect(two.bundle?.lessons.map((l) => l.id)).toEqual(['l2', 'l1']);
    const clash = loadIsolatedLessons([lessonFolder('l1', 'aa'), lessonFolder('l2', 'aa')]);
    expect(clash.bundle).toBeNull();
    expect(clash.issues.some((i) => i.message.includes('is also used at'))).toBe(true);
  });
});
