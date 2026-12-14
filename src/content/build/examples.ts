// The example files a lesson's example step needs, and the text the code tabs show.
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Lesson } from '../schema/index.ts';
import type { ExampleCode } from '../types.ts';
import type { YamlPath } from './yaml.ts';

/** True when `path` exists and is a regular file (a folder of the same name does not count). */
export function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/** True when `path` exists and is a folder. */
function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** The six files an example step needs, relative to the lesson folder. Each language's first file is its solution. */
export const EXAMPLE_FILES = {
  python: ['examples/python/solution.py', 'examples/python/test_solution.py'],
  javascript: ['examples/javascript/solution.js', 'examples/javascript/solution.test.js'],
  go: ['examples/go/solution.go', 'examples/go/solution_test.go'],
} as const;

const LANGUAGES = ['python', 'javascript', 'go'] as const;

/**
 * The text the code tabs show: the lines strictly between a line containing `region show` and the
 * next line containing `endregion` (minus any blank lines just before it), or the whole file when there
 * is no region. A region that is never closed runs to the end of the file (the build reports it).
 */
export function extractShown(source: string): string {
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex((line) => line.includes('region show'));
  if (start < 0) return source;
  const end = lines.findIndex((line, i) => i > start && line.includes('endregion'));
  const shown = lines.slice(start + 1, end < 0 ? undefined : end);
  // gofmt puts a blank line before a closing marker that follows a Go func, so blank lines at the end of a closed region are dropped.
  if (end >= 0) while (shown.length > 0 && shown[shown.length - 1]?.trim() === '') shown.pop();
  return shown.join('\n');
}

/**
 * Check 10 for one lesson: an examples folder needs an example step, and an example step needs at most
 * one copy, all six files, and at most one `region show` block per solution. Reports through `report` and returns the code tabs, or null
 * when there is no example step or something is wrong.
 */
export function checkLessonExamples(
  lesson: Lesson,
  lessonDir: string,
  report: (path: YamlPath, message: string) => void,
): ExampleCode | null {
  const indexes = lesson.steps.flatMap((step, i) => (step.kind === 'example' ? [i] : []));
  const [first, second] = indexes;
  if (first === undefined) {
    if (isDirectory(join(lessonDir, 'examples'))) {
      report(
        ['steps'],
        'This lesson has an examples folder but no example step. Add an example step, or remove examples/.',
      );
    }
    return null;
  }
  if (second !== undefined) report(['steps', second, 'kind'], 'A lesson can have at most one example step.');

  const missing = LANGUAGES.flatMap((lang) => EXAMPLE_FILES[lang]).filter(
    (name) => !isFile(join(lessonDir, name)),
  );
  if (missing.length > 0) {
    report(['steps', first, 'kind'], `This example step is missing: ${missing.join(', ')}.`);
    return null;
  }

  let sound = true;
  const code: Partial<ExampleCode> = {};
  for (const lang of LANGUAGES) {
    const name = EXAMPLE_FILES[lang][0];
    let source: string;
    try {
      source = readFileSync(join(lessonDir, name), 'utf8');
    } catch {
      report(['steps', first, 'kind'], `Couldn't read ${name} (permission denied).`);
      sound = false;
      continue;
    }
    const lines = source.split(/\r?\n/);
    const showAt = lines.findIndex((line) => line.includes('region show'));
    if (lines.filter((line) => line.includes('region show')).length > 1) {
      report(['steps', first, 'kind'], `${name} has more than one "region show" block. Use one.`);
      sound = false;
    } else if (showAt >= 0 && !lines.some((l, i) => i > showAt && l.includes('endregion'))) {
      report(['steps', first, 'kind'], `${name} has a "region show" block with no "endregion".`);
      sound = false;
    }
    code[lang] = extractShown(source);
  }
  return sound ? (code as ExampleCode) : null;
}
