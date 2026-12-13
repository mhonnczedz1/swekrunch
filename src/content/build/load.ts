// Loads the content tree: reads every YAML file, checks it against its schema, runs the
// cross-checks, and returns a typed bundle (null when any error exists) with the located issues.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join, posix, resolve } from 'node:path';
import type { z } from 'zod';
import { parseInline } from '../markdown.ts';
import { CourseSchema, FaqSchema, LessonSchema, MockSchema, PathSchema, UnitSchema } from '../schema/index.ts';
import type { CheckStep, Id, Lesson, PoolQuestion } from '../schema/index.ts';
import { RetiredSchema } from '../schema/meta.ts';
import type { Retired } from '../schema/meta.ts';
import type { BuiltLesson, ContentBundle, ExampleCode, FigureRefSite, LessonQuestion } from '../types.ts';
import {
  checkDiagnostics,
  checkExamples,
  checkFigures,
  checkGiveaways,
  checkLists,
  checkMarkdown,
  checkNames,
  checkPool,
  checkPuzzles,
  checkReview,
  checkScopedIds,
  checkTestYourself,
  checkUniqueIds,
  checkWorkshopRefs,
  lessonQuestions,
} from './cross-checks.ts';
import type { LessonNode, Loaded, Tree, UnitNode } from './cross-checks.ts';
import { collectIds, diffIds, ledgerFormatProblems, ledgerRemovals, readLedger } from './ids.ts';
import { isFile } from './examples.ts';
import type { ContentIssue } from './issues.ts';
import { parseWith, readYaml } from './yaml.ts';
import type { YamlDoc } from './yaml.ts';

export type LoadOptions = {
  /** Makes "new IDs not in the ledger yet" an error instead of a warning. */
  strict?: boolean;
  /**
   * The text of `released-ids.txt` on the previous release, for the "lines are never removed" check.
   * `null` or missing skips that check. The CLI finds it in git; this function never does.
   */
  previousLedger?: string | null;
};

/** How many unreleased IDs the warning names before it says "and N more". */
const MAX_NAMED = 5;

export type LoadResult = { bundle: ContentBundle | null; issues: ContentIssue[] };

/** Plain words for a failed read, never a stack trace. `ENOTDIR` means a file sits where a folder should be. */
function readFailure(error: unknown): string {
  const code = (error as { code?: unknown }).code;
  if (code === 'ENOTDIR') return 'Expected a folder here.';
  if (code === 'EACCES' || code === 'EPERM') return "Couldn't read this (permission denied).";
  return `Couldn't read this (${typeof code === 'string' ? code : error instanceof Error ? error.message : String(error)}).`;
}

const isDir = (_name: string, dir: boolean): boolean => dir;

function byFile(a: ContentIssue, b: ContentIssue): number {
  return a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line || a.column - b.column;
}

/** Items named in `listed` first (in that order), then any others in folder order. */
function inListOrder<T>(items: readonly T[], nameOf: (item: T) => string, listed: readonly string[]): T[] {
  const first = listed.flatMap((name) => items.filter((item) => nameOf(item) === name).slice(0, 1));
  return [...first, ...items.filter((item) => !first.includes(item))];
}

export function loadContent(root: string, opts: LoadOptions = {}): LoadResult {
  const rootName = basename(resolve(root));
  const sink: ContentIssue[] = [];
  const relative = (...parts: string[]) => posix.join(rootName, ...parts);

  /** Reports a failed read at `file` (once per file). */
  function reportRead(file: string, error: unknown): void {
    if (sink.some((issue) => issue.file === file && issue.severity === 'error' && issue.line === 1 && issue.column === 1 && issue.message === readFailure(error))) return;
    sink.push({ severity: 'error', file, line: 1, column: 1, message: readFailure(error) });
  }

  /**
   * Names of the entries of `dir` that `keep` accepts, sorted, skipping dot files. Empty when `dir` is
   * missing, or when it can't be read (a file where a folder should be, no permission), which is reported at `file`.
   */
  function entries(dir: string, file: string, keep: (name: string, isDir: boolean) => boolean): string[] {
    if (!existsSync(dir)) return [];
    try {
      return readdirSync(dir, { withFileTypes: true })
        .filter((entry) => !entry.name.startsWith('.') && keep(entry.name, entry.isDirectory()))
        .map((entry) => entry.name)
        .sort();
    } catch (error) {
      reportRead(file, error);
      return [];
    }
  }

  /** The text of `abs`, or null (reported at `file`) when it can't be read. */
  function readText(abs: string, file: string): string | null {
    try {
      return readFileSync(abs, 'utf8');
    } catch (error) {
      reportRead(file, error);
      return null;
    }
  }

  function loadYaml<T>(abs: string, file: string, schema: z.ZodType<T>, what: string): Loaded<T> | null {
    if (!isFile(abs)) {
      const message = existsSync(abs) ? `${what} is a folder, not a file.` : `Missing ${what}.`;
      sink.push({ severity: 'error', file, line: 1, column: 1, message });
      return null;
    }
    const text = readText(abs, file);
    if (text === null) return null;
    const doc = readYaml(file, text);
    const { value, issues } = parseWith(schema, doc);
    sink.push(...issues);
    return { file, lines: text.split('\n'), doc, schema, value };
  }

  /** A warning for each `<name>.yml` in `dirAbs` (the loader only reads `.yaml`). */
  function warnYml(dirAbs: string, relParts: string[], names: string[]): void {
    for (const name of names) {
      if (!isFile(join(dirAbs, name))) continue;
      const message = 'Use the .yaml extension. This file is ignored.';
      sink.push({ severity: 'warning', file: relative(...relParts, name), line: 1, column: 1, message });
    }
  }

  /** True when `figures.tsx` exists. A folder of that name is reported (a file is required). */
  function lessonHasFigures(lessonAbs: string, file: string): boolean {
    const abs = join(lessonAbs, 'figures.tsx');
    if (!existsSync(abs)) return false;
    if (!isFile(abs)) sink.push({ severity: 'error', file, line: 1, column: 1, message: 'figures.tsx must be a file.' });
    return true;
  }

  const tree: Tree = {
    path: loadYaml(join(root, 'path.yaml'), relative('path.yaml'), PathSchema, 'path.yaml'),
    courses: [],
    mocks: [],
    faq: null,
  };

  warnYml(root, [], ['path.yml', 'faq.yml', 'retired.yml']);
  for (const courseDir of entries(join(root, 'courses'), relative('courses'), isDir)) {
    const courseAbs = join(root, 'courses', courseDir);
    warnYml(courseAbs, ['courses', courseDir], ['course.yml']);
    const units: UnitNode[] = entries(courseAbs, relative('courses', courseDir), isDir).map((unitDir) => {
      const unitAbs = join(courseAbs, unitDir);
      warnYml(unitAbs, ['courses', courseDir, unitDir], ['unit.yml']);
      const lessons: LessonNode[] = entries(unitAbs, relative('courses', courseDir, unitDir), isDir).map((lessonDir) => {
        const absDir = join(unitAbs, lessonDir);
        warnYml(absDir, ['courses', courseDir, unitDir, lessonDir], ['lesson.yml']);
        return {
          dir: lessonDir,
          absDir,
          hasFigures: lessonHasFigures(absDir, relative('courses', courseDir, unitDir, lessonDir, 'figures.tsx')),
          loaded: loadYaml(
            join(absDir, 'lesson.yaml'),
            relative('courses', courseDir, unitDir, lessonDir, 'lesson.yaml'),
            LessonSchema,
            'lesson.yaml',
          ),
        };
      });
      return {
        dir: unitDir,
        lessons,
        loaded: loadYaml(
          join(unitAbs, 'unit.yaml'),
          relative('courses', courseDir, unitDir, 'unit.yaml'),
          UnitSchema,
          'unit.yaml',
        ),
      };
    });
    tree.courses.push({
      dir: courseDir,
      units,
      loaded: loadYaml(
        join(courseAbs, 'course.yaml'),
        relative('courses', courseDir, 'course.yaml'),
        CourseSchema,
        'course.yaml',
      ),
    });
  }

  const mockFiles = entries(join(root, 'mocks'), relative('mocks'), (_file, dir) => !dir);
  for (const name of mockFiles.filter((file) => file.endsWith('.yml'))) {
    warnYml(join(root, 'mocks'), ['mocks'], [name]);
  }
  for (const name of mockFiles.filter((file) => file.endsWith('.yaml'))) {
    tree.mocks.push({
      name: name.slice(0, -'.yaml'.length),
      loaded: loadYaml(join(root, 'mocks', name), relative('mocks', name), MockSchema, name),
    });
  }
  if (existsSync(join(root, 'faq.yaml'))) {
    tree.faq = loadYaml(join(root, 'faq.yaml'), relative('faq.yaml'), FaqSchema, 'faq.yaml');
  }

  checkNames(tree, sink);
  checkLists(tree, sink);
  checkUniqueIds(tree, sink);
  checkScopedIds(tree, sink);
  checkReview(tree, sink);
  checkPool(tree, sink);
  checkPuzzles(tree, sink);
  checkMarkdown(tree, sink);
  const figureRefs = checkFigures(tree, sink);
  const exampleCode = checkExamples(tree, sink);
  checkWorkshopRefs(tree, sink);
  checkDiagnostics(tree, sink);
  checkTestYourself(tree, sink);
  checkGiveaways(tree, sink);

  const bundle = sink.some((issue) => issue.severity === 'error') ? null : buildBundle(tree, figureRefs, exampleCode);
  checkLedger(root, rootName, bundle, opts, sink);
  const issues = sink.sort(byFile);
  if (issues.some((issue) => issue.severity === 'error')) return { bundle: null, issues };
  return { bundle, issues };
}

/**
 * The released-ID checks. A missing `released-ids.txt` means nothing has shipped: no ID can be gone,
 * and the "new IDs aren't listed" check has nothing to compare with, so it stays quiet until
 * `content:lock` writes the first ledger. With `strict`, a missing ledger is an error (once the content
 * holds any ID). A missing `retired.yaml` means none retired.
 * Gone, reused, and unreleased need the IDs of a tree that loaded, so they run only when it has no
 * other errors. The deleted-line check and the file's own format errors run regardless.
 */
function checkLedger(
  root: string,
  rootName: string,
  bundle: ContentBundle | null,
  opts: LoadOptions,
  sink: ContentIssue[],
): void {
  const error = (file: string, line: number, column: number, message: string): void => {
    sink.push({ severity: 'error', file, line, column, message });
  };
  const ledgerFile = posix.join(rootName, 'released-ids.txt');
  const retiredFile = posix.join(rootName, 'retired.yaml');
  const ledgerPath = join(root, 'released-ids.txt');
  let ledgerText: string | null = null;
  if (isFile(ledgerPath)) {
    try {
      ledgerText = readFileSync(ledgerPath, 'utf8');
    } catch (cause) {
      error(ledgerFile, 1, 1, readFailure(cause));
      return;
    }
  } else if (existsSync(ledgerPath)) {
    error(ledgerFile, 1, 1, 'released-ids.txt is a folder, not a file.');
    return;
  }
  const { entries, problems } = readLedger(ledgerText ?? '');

  for (const { line, message } of problems) error(ledgerFile, line, 1, `This line isn't a valid ID. ${message}`);
  // `content:lock` fixes these, so they are warnings, and errors under --strict (CI).
  const formatSeverity = opts.strict === true ? 'error' : 'warning';
  for (const { line, kind } of ledgerFormatProblems(ledgerText ?? '')) {
    const what = kind === 'crlf' ? 'has CRLF line endings' : kind === 'unsorted' ? "isn't sorted" : 'has a duplicate line';
    sink.push({ severity: formatSeverity, file: ledgerFile, line, column: 1, message: `${ledgerFile} ${what}. Run npm run content:lock.` });
  }
  if (typeof opts.previousLedger === 'string') {
    for (const key of ledgerRemovals(opts.previousLedger, ledgerText ?? '')) {
      error(
        ledgerFile,
        1,
        1,
        `"${key}" was deleted from ${ledgerFile}. Lines are never removed. Retire the ID instead.`,
      );
    }
  }

  const retired = loadRetired(join(root, 'retired.yaml'), retiredFile, sink);
  if (retired !== null) checkRetired(retired, retiredFile, sink);
  if (ledgerText === null && opts.strict === true && bundle !== null && collectIds(bundle).length > 0) {
    error(ledgerFile, 1, 1, `${ledgerFile} is missing. Run npm run content:lock.`);
    return;
  }
  if (bundle === null || retired === null || problems.length > 0 || ledgerText === null) return;

  const current = collectIds(bundle);
  const { gone, reused, unreleased } = diffIds({ current, released: entries.map((e) => e.key), retired: retired.value });
  for (const key of gone) {
    const line = entries.find((entry) => entry.key === key)?.line ?? 1;
    error(ledgerFile, line, 1, `"${key}" shipped and is gone. Restore it, or list it in ${retiredFile}.`);
  }
  for (const key of reused) {
    const index = retired.value.retired.findIndex((entry) => entry.id === key);
    const spot = retired.doc.locate(['retired', index, 'id']);
    error(retiredFile, spot.line, spot.column, `"${key}" is retired. IDs are never reused, so pick a new one.`);
  }
  if (unreleased.length > 0) {
    const count = unreleased.length === 1 ? '1 new ID isn\'t' : `${unreleased.length} new IDs aren't`;
    const shown = unreleased.slice(0, MAX_NAMED).join(', ');
    const named = unreleased.length > MAX_NAMED ? `${shown}, and ${unreleased.length - MAX_NAMED} more` : shown;
    sink.push({
      severity: opts.strict === true ? 'error' : 'warning',
      file: ledgerFile,
      line: 1,
      column: 1,
      message: `${count} in ${ledgerFile} yet (${named}). Run npm run content:lock.`,
    });
  }
}

/** Retired IDs are listed once each, and a reason is inline markdown. */
function checkRetired(retired: { value: Retired; doc: YamlDoc }, file: string, sink: ContentIssue[]): void {
  const first = new Map<string, number>();
  retired.value.retired.forEach((entry, i) => {
    const earlier = first.get(entry.id);
    if (earlier === undefined) {
      first.set(entry.id, i);
      return;
    }
    const spot = retired.doc.locate(['retired', i, 'id']);
    const line = retired.doc.locate(['retired', earlier, 'id']).line;
    sink.push({
      severity: 'error',
      file,
      line: spot.line,
      column: spot.column,
      message: `"${entry.id}" is listed twice in retired.yaml. The first is on line ${line}.`,
    });
  });
  retired.value.retired.forEach((entry, i) => {
    const spot = retired.doc.locate(['retired', i, 'reason']);
    for (const error of parseInline(entry.reason).errors) {
      sink.push({ severity: 'error', file, line: spot.contentLine, column: spot.column, message: error.message });
    }
  });
}

/** `retired.yaml` read and checked. Missing or empty means nothing is retired. `null` when it has errors. */
function loadRetired(abs: string, file: string, sink: ContentIssue[]): { value: Retired; doc: YamlDoc } | null {
  if (existsSync(abs) && !isFile(abs)) {
    sink.push({ severity: 'error', file, line: 1, column: 1, message: 'retired.yaml is a folder, not a file.' });
    return null;
  }
  if (!existsSync(abs)) return { value: { retired: [] }, doc: readYaml(file, '') };
  let text: string;
  try {
    text = readFileSync(abs, 'utf8');
  } catch (cause) {
    sink.push({ severity: 'error', file, line: 1, column: 1, message: readFailure(cause) });
    return null;
  }
  const doc = readYaml(file, text);
  if (text.trim() === '' && doc.issues.length === 0) return { value: { retired: [] }, doc };
  const { value, issues } = parseWith(RetiredSchema, doc);
  sink.push(...issues);
  return value === null || issues.some((issue) => issue.severity === 'error') ? null : { value, doc };
}

/** The value of a loaded file, as a list of zero or one (so a missing file simply drops out). */
function present<T>(loaded: Loaded<T> | null): T[] {
  return loaded !== null && loaded.value !== null ? [loaded.value] : [];
}

/**
 * One pool entry, built field by field so nothing from a check step leaks in. A check step's `body`
 * and `figure` are lesson prose for that step, not part of the question; a pool question's own stay.
 */
function poolEntry(question: CheckStep | PoolQuestion, from: 'check' | 'pool', lessonId: Id): LessonQuestion {
  const common = {
    id: question.id,
    question: question.question,
    ...(from === 'pool' && question.body !== undefined ? { body: question.body } : {}),
    ...(from === 'pool' && question.figure !== undefined ? { figure: question.figure } : {}),
    concept: question.concept,
    difficulty: question.difficulty,
    lessonId,
    from,
  };
  switch (question.format) {
    case 'choice':
      return { ...common, format: 'choice', options: question.options, answer: question.answer };
    case 'truefalse':
      return { ...common, format: 'truefalse', answer: question.answer, why: question.why };
    case 'match':
      return { ...common, format: 'match', pairs: question.pairs, why: question.why };
  }
}

function buildLesson(
  lesson: Lesson,
  ids: { courseId: Id; unitId: Id },
  code: ExampleCode | null,
): BuiltLesson {
  const questionPool = lessonQuestions(lesson).map(({ question, from }) => poolEntry(question, from, lesson.id));
  const reviewItems =
    lesson.review ??
    lesson.steps.filter((s) => s.kind === 'check' || s.kind === 'build' || s.kind === 'probe').map((s) => s.id);
  return { ...lesson, ...ids, questionPool, reviewItems, exampleCode: code };
}

/** Only called when there are no errors, so every file below loaded and passed its schema. */
function buildBundle(
  tree: Tree,
  figureRefs: FigureRefSite[],
  exampleCode: Map<LessonNode, ExampleCode | null>,
): ContentBundle | null {
  const [path] = present(tree.path);
  if (!path) return null;
  const bundle: ContentBundle = {
    path,
    courses: [],
    units: [],
    lessons: [],
    mocks: tree.mocks.flatMap((mock) => present(mock.loaded)),
    faq: present(tree.faq)[0] ?? [],
    figureRefs,
    lessonsWithFigures: [],
  };
  for (const courseNode of inListOrder(tree.courses, (c) => c.dir, path.courses)) {
    const [course] = present(courseNode.loaded);
    if (!course) continue;
    bundle.courses.push(course);
    for (const unitNode of inListOrder(courseNode.units, (u) => u.dir, course.units)) {
      const [unit] = present(unitNode.loaded);
      if (!unit) continue;
      bundle.units.push({ ...unit, courseId: course.id });
      for (const lessonNode of inListOrder(unitNode.lessons, (l) => l.dir, unit.lessons)) {
        const [lesson] = present(lessonNode.loaded);
        if (!lesson) continue;
        const ids = { courseId: course.id, unitId: unit.id };
        bundle.lessons.push(buildLesson(lesson, ids, exampleCode.get(lessonNode) ?? null));
        if (lessonNode.hasFigures) bundle.lessonsWithFigures.push(lesson.id);
      }
    }
  }
  return bundle;
}
