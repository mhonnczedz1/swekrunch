// Finding the examples under content/courses and the static checks on each one: the six files,
// the tests in them, and the JavaScript imports.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXAMPLE_FILES, isFile } from '../../src/content/build/examples.ts';

export const LANGUAGES = ['python', 'javascript', 'go'] as const;
export type Language = (typeof LANGUAGES)[number];
/** `lessonDir` is absolute; `rel` is the posix path from the repo root, e.g. content/courses/c1/u1/l1. */
export type Example = { lessonDir: string; rel: string };
/** `language` is null when the failure is not tied to one language. */
export type Failure = { language: Language | null; text: string };
export const MIN_TESTS = 3;

/** Names of the sub-folders of `dir`, sorted, without dot folders. [] when `dir` can't be listed. */
function subfolders(dir: string): string[] {
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
  } catch {
    return [];
  }
}

/**
 * Lesson folders (`content/courses/<course>/<unit>/<lesson>`) that hold an `examples/` folder,
 * sorted. Dot folders are skipped. [] when `content/courses` is missing.
 */
export function findExamples(root: string): Example[] {
  const found: Example[] = [];
  for (const course of subfolders(join(root, 'content/courses'))) {
    for (const unit of subfolders(join(root, 'content/courses', course))) {
      for (const lesson of subfolders(join(root, 'content/courses', course, unit))) {
        const lessonDir = join(root, 'content/courses', course, unit, lesson);
        if (subfolders(lessonDir).includes('examples')) {
          found.push({ lessonDir, rel: `content/courses/${course}/${unit}/${lesson}` });
        }
      }
    }
  }
  return found;
}

const words = (text: string): string => text.trim().split(/\s+/).filter(Boolean).join(' ');

/**
 * Normalized names (lowercase words joined by one space) of the top-level tests in `source`, in
 * file order. Only definitions at column 0 count: Python `def test_<name>(`, JavaScript
 * `test('<name>'` or `test("<name>"`, Go `func Test<Name>(t *testing.T)`.
 */
export function listTests(language: Language, source: string): string[] {
  const names: string[] = [];
  for (const line of source.split(/\r?\n/)) {
    if (language === 'python') {
      const m = /^def test_(\w*)\(/.exec(line);
      if (m) names.push(words((m[1] ?? '').replaceAll('_', ' ')).toLowerCase());
    } else if (language === 'javascript') {
      const m = /^test\((['"])((?:\\.|(?!\1).)*)\1/.exec(line);
      if (m) names.push(words((m[2] ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ')));
    } else {
      const m = /^func Test(\w*)\(t \*testing\.T\)/.exec(line);
      if (m) {
        const parts = (m[1] ?? '').replaceAll('_', ' ').split(/(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/);
        names.push(words(parts.join(' ')).toLowerCase());
      }
    }
  }
  return names.filter((name) => name !== '');
}

/**
 * Module specifiers in a JavaScript file, with the 1-based line of each specifier string.
 *
 * A small scanner, not a parser. It skips comments, and string and template literals (so text that
 * merely mentions an import is ignored), and reads the rest as words, strings, and punctuation.
 * It reports a string that follows `import`, `from`, `import(`, or `require(` (not after a `.`).
 * Known limits: it doesn't understand regex literals or `${}` nesting inside templates, and it
 * can't see a specifier built at run time (`import(name)`).
 */
export function findImports(source: string): { specifier: string; line: number }[] {
  type Token = { kind: 'word' | 'string' | 'punct'; text: string; line: number };
  const tokens: Token[] = [];
  let line = 1;
  let i = 0;
  while (i < source.length) {
    const ch = source.charAt(i);
    const next = source.charAt(i + 1);
    if (ch === '\n') {
      line++;
      i++;
    } else if (/\s/.test(ch)) {
      i++;
    } else if (ch === '/' && next === '/') {
      while (i < source.length && source.charAt(i) !== '\n') i++;
    } else if (ch === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      const stop = end < 0 ? source.length : end + 2;
      for (; i < stop; i++) if (source.charAt(i) === '\n') line++;
    } else if (ch === '"' || ch === "'" || ch === '`') {
      const start = line;
      let text = '';
      i++;
      while (i < source.length && source.charAt(i) !== ch) {
        if (source.charAt(i) === '\\') {
          i++;
          if (source.charAt(i) === '\n') line++;
        } else if (source.charAt(i) === '\n') {
          if (ch !== '`') break; // an unterminated quote ends at the line break
          line++;
        }
        text += source.charAt(i);
        i++;
      }
      if (source.charAt(i) === ch) i++; // an unterminated quote stops at the line break, which the main loop counts
      // A template literal is skipped, never read as a specifier.
      tokens.push({ kind: ch === '`' ? 'punct' : 'string', text, line: start });
    } else if (/[\w$]/.test(ch)) {
      let text = '';
      while (i < source.length && /[\w$]/.test(source.charAt(i))) text += source.charAt(i++);
      tokens.push({ kind: 'word', text, line });
    } else {
      tokens.push({ kind: 'punct', text: ch, line });
      i++;
    }
  }

  const found: { specifier: string; line: number }[] = [];
  tokens.forEach((token, at) => {
    if (token.kind !== 'string') return;
    const prev = tokens[at - 1];
    const before = tokens[at - 2];
    if (prev?.kind === 'word' && (prev.text === 'import' || prev.text === 'from')) {
      found.push({ specifier: token.text, line: token.line });
    } else if (prev?.text === '(' && before?.kind === 'word' && (before.text === 'import' || before.text === 'require')) {
      if (tokens[at - 3]?.text !== '.') found.push({ specifier: token.text, line: token.line });
    }
  });
  return found;
}

/** Only the standard library ("node:" modules) and files in the example's own folder ("./", never "..") are allowed. */
function allowedImport(specifier: string): boolean {
  if (specifier.startsWith('node:')) return true;
  return specifier.startsWith('./') && !specifier.split('/').includes('..');
}

/** The static checks for one example: the six files, test counts, test names, and JavaScript imports. */
export function checkExample(example: Example): Failure[] {
  const failures: Failure[] = [];
  const sources: Partial<Record<Language, { solution: string; tests: string }>> = {};

  for (const language of LANGUAGES) {
    const [solutionName, testName] = EXAMPLE_FILES[language];
    const present = [solutionName, testName].filter((name) => {
      if (isFile(join(example.lessonDir, name))) return true;
      failures.push({ language, text: `${example.rel}/${name} is missing.` });
      return false;
    });
    if (present.length < 2) continue;
    try {
      sources[language] = {
        solution: readFileSync(join(example.lessonDir, solutionName), 'utf8'),
        tests: readFileSync(join(example.lessonDir, testName), 'utf8'),
      };
    } catch {
      failures.push({ language, text: `${example.rel}/${solutionName} or ${testName} couldn't be read (permission denied).` });
    }
  }

  const names: Partial<Record<Language, string[]>> = {};
  for (const language of LANGUAGES) {
    const source = sources[language];
    if (!source) continue;
    const list = listTests(language, source.tests);
    names[language] = list;
    if (list.length < MIN_TESTS) {
      failures.push({
        language,
        text: `${example.rel}/${EXAMPLE_FILES[language][1]} has ${list.length} ${list.length === 1 ? 'test' : 'tests'}. Each example needs at least ${MIN_TESTS} (the normal case and two edge cases).`,
      });
    }
  }

  const compared = LANGUAGES.filter((language) => names[language] !== undefined);
  if (compared.length > 1) {
    const all = new Set(compared.flatMap((language) => names[language] ?? []));
    const gaps = compared.flatMap((language) => {
      const have = new Set(names[language]);
      const missing = [...all].filter((name) => !have.has(name));
      return missing.length > 0 ? [{ language, missing }] : [];
    });
    const first = gaps[0];
    if (first) {
      const parts = gaps.map((gap) => `Missing in ${gap.language}: ${gap.missing.map((name) => `"${name}"`).join(', ')}.`);
      failures.push({ language: first.language, text: `${example.rel}/examples: test names differ between languages. ${parts.join(' ')}` });
    }
  }

  const js = sources.javascript;
  const [jsSolution, jsTests] = EXAMPLE_FILES.javascript;
  for (const [name, source] of js === undefined ? [] : [[jsSolution, js.solution], [jsTests, js.tests]] as const) {
    for (const { specifier, line } of findImports(source)) {
      if (allowedImport(specifier)) continue;
      failures.push({
        language: 'javascript',
        text: `${example.rel}/${name}:${line}: imports "${specifier}". Examples use only the standard library ("node:" modules) and files in their own folder ("./").`,
      });
    }
  }
  return failures;
}
