// @vitest-environment node
// content/templates/lesson.yaml is the copy-and-fill starting point from content/README.md. It must stay a valid
// lesson, hold every step kind, and stay out of the build (the loader only reads content/courses and path.yaml).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadContent } from './build/load.ts';
import { parseWith, readYaml } from './build/yaml.ts';
import { LessonSchema, STEP_KINDS } from './schema/lesson.ts';

const ROOT = resolve(import.meta.dirname, '../../content');
const FILE = 'content/templates/lesson.yaml';
const text = readFileSync(resolve(ROOT, 'templates/lesson.yaml'), 'utf8');
const { value, issues } = parseWith(LessonSchema, readYaml(FILE, text));

describe('lesson template', () => {
  it('parses as a standalone lesson with no issues', () => {
    expect(issues).toEqual([]);
    expect(value).not.toBeNull();
  });

  it('holds every step kind at least once', () => {
    const kinds = new Set(value?.steps.map((step) => step.kind));
    expect([...STEP_KINDS].filter((kind) => !kinds.has(kind))).toEqual([]);
  });

  it('has a comment for every step kind', () => {
    for (const kind of STEP_KINDS) expect(text).toMatch(new RegExp(`^\\s*#.*\\b${kind}\\b`, 'm'));
  });

  it('is ignored by the loader, so the real tree still has its three lessons', () => {
    const { bundle } = loadContent(ROOT);
    expect(bundle?.lessons).toHaveLength(3);
  });
});
