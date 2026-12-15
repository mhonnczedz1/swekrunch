// The cross-file checks of the content build, one exported function per numbered check.
// Each takes the loaded tree and pushes located issues onto a shared list. Checks skip any file
// whose own schema check already failed, since there is nothing trustworthy to compare.
import { z } from 'zod';
import { parseInline, parseMarkdown } from '../markdown.ts';
import type { MdBlock, MdError } from '../markdown.ts';
import { validatePuzzle } from '../puzzle-rules.ts';
import type {
  CheckStep,
  Course,
  Faq,
  Lesson,
  Mock,
  Path,
  PoolQuestion,
  Unit,
} from '../schema/index.ts';
import type { ExampleCode, FigureRefSite } from '../types.ts';
import { checkLessonExamples } from './examples.ts';
import type { ContentIssue } from './issues.ts';
import type { YamlDoc, YamlPath } from './yaml.ts';

// ---------------------------------------------------------------------------
// The loaded tree
// ---------------------------------------------------------------------------

/** One YAML file as the loader read it. `value` is null when its schema check failed. */
export type Loaded<T> = {
  /** Relative to the parent of `content/`, with `/` separators. */
  file: string;
  /** The file's lines, for telling a `|` block from other scalars. */
  lines: string[];
  doc: YamlDoc;
  schema: z.ZodType;
  value: T | null;
};
type Ok<T> = Loaded<T> & { value: T };

export type LessonNode = { dir: string; absDir: string; hasFigures: boolean; loaded: Loaded<Lesson> | null };
export type UnitNode = { dir: string; loaded: Loaded<Unit> | null; lessons: LessonNode[] };
export type CourseNode = { dir: string; loaded: Loaded<Course> | null; units: UnitNode[] };
export type MockNode = { name: string; loaded: Loaded<Mock> | null };
export type Tree = {
  path: Loaded<Path> | null;
  courses: CourseNode[];
  mocks: MockNode[];
  faq: Loaded<Faq> | null;
};

export type LessonEntry = { course: CourseNode; unit: UnitNode; node: LessonNode; loaded: Ok<Lesson> };

function ok<T>(loaded: Loaded<T> | null): Ok<T> | null {
  return loaded !== null && loaded.value !== null ? (loaded as Ok<T>) : null;
}

/** Every lesson whose YAML passed its schema, in folder order. */
export function lessonEntries(tree: Tree): LessonEntry[] {
  return tree.courses.flatMap((course) =>
    course.units.flatMap((unit) =>
      unit.lessons.flatMap((node) => {
        const loaded = ok(node.loaded);
        return loaded ? [{ course, unit, node, loaded }] : [];
      }),
    ),
  );
}

function validMocks(tree: Tree): Ok<Mock>[] {
  return tree.mocks.flatMap((m) => {
    const loaded = ok(m.loaded);
    return loaded ? [loaded] : [];
  });
}

// ---------------------------------------------------------------------------
// Reporting
// ---------------------------------------------------------------------------

type Sink = ContentIssue[];
type Where = { file: string; doc: YamlDoc };

/** Adds an issue at the YAML value `path` (or, with `target: 'key'`, at its key). */
function report(
  sink: Sink,
  at: Where,
  path: YamlPath,
  message: string,
  severity: ContentIssue['severity'] = 'error',
  target?: 'key',
): void {
  const { line, column } = at.doc.locate(path, target);
  sink.push({ severity, file: at.file, line, column, message });
}

function reportAtTop(sink: Sink, at: Where, message: string, severity: ContentIssue['severity']): void {
  sink.push({ severity, file: at.file, line: 1, column: 1, message });
}

function valueAt(root: unknown, path: YamlPath): unknown {
  let current = root;
  for (const segment of path) {
    if (current === null || typeof current !== 'object') return undefined;
    current = (current as Record<string | number, unknown>)[segment];
  }
  return current;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

// ---------------------------------------------------------------------------
// The questions of a lesson
// ---------------------------------------------------------------------------

type AnyQuestion = CheckStep | PoolQuestion;
type QuestionRef = { id: string; path: YamlPath; question: AnyQuestion; from: 'check' | 'pool' };

/** The check steps, then the pool, in file order. */
export function lessonQuestions(lesson: Lesson): QuestionRef[] {
  const checks = lesson.steps.flatMap((step, i): QuestionRef[] =>
    step.kind === 'check' ? [{ id: step.id, path: ['steps', i], question: step, from: 'check' }] : [],
  );
  const pool = lesson.pool.map(
    (question, i): QuestionRef => ({ id: question.id, path: ['pool', i], question, from: 'pool' }),
  );
  return [...checks, ...pool];
}

// ---------------------------------------------------------------------------
// Check 1: folder and file names equal the IDs inside them
// ---------------------------------------------------------------------------

export function checkNames(tree: Tree, sink: Sink): void {
  const compare = (loaded: Ok<{ id: string }> | null, name: string, what: string, kind: 'folder' | 'file') => {
    if (loaded !== null && loaded.value.id !== name) {
      const label = kind === 'folder' ? 'folder name' : 'file name';
      report(sink, loaded, ['id'], `The ${label} "${name}" doesn't match the ${what} ID "${loaded.value.id}".`);
    }
  };
  for (const course of tree.courses) {
    compare(ok(course.loaded), course.dir, 'course', 'folder');
    for (const unit of course.units) {
      compare(ok(unit.loaded), unit.dir, 'unit', 'folder');
      for (const lesson of unit.lessons) compare(ok(lesson.loaded), lesson.dir, 'lesson', 'folder');
    }
  }
  for (const mock of tree.mocks) compare(ok(mock.loaded), mock.name, 'mock', 'file');
}

// ---------------------------------------------------------------------------
// Check 2: lists match folders
// ---------------------------------------------------------------------------

/** Each listed ID needs a folder and appears once. With `exact`, every folder must also be listed. */
function compareList(
  sink: Sink,
  loaded: Ok<unknown>,
  key: 'courses' | 'units' | 'lessons',
  listed: readonly string[],
  folders: readonly string[],
  what: string,
  listFile: string,
  exact: boolean,
): void {
  const seen = new Set<string>();
  listed.forEach((id, i) => {
    if (seen.has(id)) report(sink, loaded, [key, i], `${what} "${id}" is listed twice.`);
    seen.add(id);
    if (!folders.includes(id)) report(sink, loaded, [key, i], `${what} "${id}" is listed in ${listFile} but has no folder.`);
  });
  if (!exact) return;
  for (const folder of folders) {
    if (!listed.includes(folder)) report(sink, loaded, [key], `${what} folder "${folder}" isn't listed in ${listFile}.`, 'error', 'key');
  }
}

export function checkLists(tree: Tree, sink: Sink): void {
  const path = ok(tree.path);
  if (path) {
    const folders = tree.courses.map((c) => c.dir);
    compareList(sink, path, 'courses', path.value.courses, folders, 'Course', 'path.yaml', false);
    // A course nobody lists still builds, but learners can't reach it, so it is a warning (the folder may be work in progress).
    for (const course of tree.courses) {
      if (course.loaded !== null && !path.value.courses.includes(course.dir)) {
        reportAtTop(sink, course.loaded, `Course "${course.dir}" isn't in path.yaml, so learners won't see it.`, 'warning');
      }
    }
  }
  for (const course of tree.courses) {
    const loaded = ok(course.loaded);
    if (loaded) {
      const folders = course.units.map((u) => u.dir);
      compareList(sink, loaded, 'units', loaded.value.units, folders, 'Unit', 'course.yaml', true);
    }
    for (const unit of course.units) {
      const unitLoaded = ok(unit.loaded);
      if (!unitLoaded) continue;
      const folders = unit.lessons.map((l) => l.dir);
      compareList(sink, unitLoaded, 'lessons', unitLoaded.value.lessons, folders, 'Lesson', 'unit.yaml', true);
    }
  }
}

// ---------------------------------------------------------------------------
// Check 3: IDs unique across all content
// ---------------------------------------------------------------------------

export function checkUniqueIds(tree: Tree, sink: Sink): void {
  const first = new Map<string, { file: string; line: number }>();
  const claim = (label: string, id: string, at: Where, path: YamlPath) => {
    const { line } = at.doc.locate(path);
    const key = `${label}:${id}`;
    const earlier = first.get(key);
    if (earlier) {
      report(sink, at, path, `${label} ID "${id}" is also used at ${earlier.file}:${earlier.line}.`);
    } else {
      first.set(key, { file: at.file, line });
    }
  };

  for (const course of tree.courses) {
    const loaded = ok(course.loaded);
    if (loaded) claim('Course', loaded.value.id, loaded, ['id']);
    for (const unit of course.units) {
      const unitLoaded = ok(unit.loaded);
      if (unitLoaded) claim('Unit', unitLoaded.value.id, unitLoaded, ['id']);
    }
  }
  for (const { loaded } of lessonEntries(tree)) {
    claim('Lesson', loaded.value.id, loaded, ['id']);
    // A step ID repeated inside the lesson is check 4's to report, so check 3 skips the repeat.
    const stepIds = new Set<string>();
    loaded.value.steps.forEach((step, i) => {
      const repeated = stepIds.has(step.id);
      stepIds.add(step.id);
      if (repeated) return;
      if (step.kind === 'check') claim('Question', step.id, loaded, ['steps', i, 'id']);
      if (step.kind === 'rule') claim('Rule', step.id, loaded, ['steps', i, 'id']);
    });
    loaded.value.pool.forEach((question, i) => claim('Question', question.id, loaded, ['pool', i, 'id']));
  }
  for (const mock of validMocks(tree)) claim('Mock', mock.value.id, mock, ['id']);
  const faq = ok(tree.faq);
  faq?.value.forEach((entry, i) => claim('FAQ', entry.id, faq, [i, 'id']));
}

// ---------------------------------------------------------------------------
// Check 4: IDs unique inside a lesson or a mock
// ---------------------------------------------------------------------------

function repeats(
  sink: Sink,
  at: Where,
  items: readonly { id: string }[],
  listKey: string,
  label: string,
  scope: string,
): void {
  const seen = new Map<string, number>();
  items.forEach((item, i) => {
    const earlier = seen.get(item.id);
    if (earlier !== undefined) {
      const { line } = at.doc.locate([listKey, earlier, 'id']);
      report(sink, at, [listKey, i, 'id'], `${label} ID "${item.id}" is used twice in this ${scope}. The first is on line ${line}.`);
    } else {
      seen.set(item.id, i);
    }
  });
}

export function checkScopedIds(tree: Tree, sink: Sink): void {
  for (const { loaded } of lessonEntries(tree)) {
    repeats(sink, loaded, loaded.value.steps, 'steps', 'Step', 'lesson');
    repeats(sink, loaded, loaded.value.concepts, 'concepts', 'Concept', 'lesson');
    // A check step shares the "Question" ID space with the pool, which check 3 already reports. Other steps are
    // matched here, so a pool question and a step can't share an ID in one lesson. Other cross-kind matches are fine.
    const steps = loaded.value.steps;
    loaded.value.pool.forEach((question, i) => {
      const at = steps.findIndex((step) => step.kind !== 'check' && step.id === question.id);
      if (at < 0) return;
      const { line } = loaded.doc.locate(['steps', at, 'id']);
      report(sink, loaded, ['pool', i, 'id'], `Question ID "${question.id}" is also a step ID in this lesson. The step is on line ${line}.`);
    });
  }
  for (const mock of validMocks(tree)) repeats(sink, mock, mock.value.steps, 'steps', 'Step', 'mock');
}

// ---------------------------------------------------------------------------
// Check 5: review names check, build, or probe steps
// ---------------------------------------------------------------------------

const REVIEWABLE = ['check', 'build', 'probe'];

export function checkReview(tree: Tree, sink: Sink): void {
  for (const { loaded } of lessonEntries(tree)) {
    const allowed = new Set(loaded.value.steps.filter((s) => REVIEWABLE.includes(s.kind)).map((s) => s.id));
    const seen = new Map<string, number>();
    loaded.value.review?.forEach((id, i) => {
      const earlier = seen.get(id);
      if (earlier !== undefined) {
        const { line } = loaded.doc.locate(['review', earlier]);
        report(sink, loaded, ['review', i], `"${id}" is listed twice in review. The first is on line ${line}.`);
        return;
      }
      seen.set(id, i);
      if (!allowed.has(id)) report(sink, loaded, ['review', i], `"${id}" isn't a check, build, or probe step in this lesson.`);
    });
  }
}

// ---------------------------------------------------------------------------
// Check 6: the question pool
// ---------------------------------------------------------------------------

const MIN_QUESTIONS = 15;
const MIN_HARD = 3;

export function checkPool(tree: Tree, sink: Sink): void {
  for (const { loaded } of lessonEntries(tree)) {
    const lesson = loaded.value;
    const questions = lessonQuestions(lesson);
    if (questions.length < MIN_QUESTIONS) {
      report(
        sink,
        loaded,
        ['pool'],
        `This lesson has ${plural(questions.length, 'question', 'questions')} (checks plus pool). It needs at least ${MIN_QUESTIONS}.`,
        'error',
        'key',
      );
    }
    const hard = questions.filter((q) => q.question.difficulty === 3).length;
    if (hard < MIN_HARD) {
      const count = hard === 1 ? '1 question is' : `${hard} questions are`;
      report(sink, loaded, ['pool'], `Only ${count} difficulty 3. A lesson needs at least ${MIN_HARD}.`, 'error', 'key');
    }
    const known = new Set(lesson.concepts.map((c) => c.id));
    const used = new Set(questions.map((q) => q.question.concept));
    lesson.concepts.forEach((concept, i) => {
      if (!used.has(concept.id)) report(sink, loaded, ['concepts', i, 'id'], `Concept "${concept.id}" has no questions.`);
    });
    for (const q of questions) {
      if (!known.has(q.question.concept)) {
        report(sink, loaded, [...q.path, 'concept'], `Concept "${q.question.concept}" isn't in this lesson's concepts.`);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Check 7: puzzles
// ---------------------------------------------------------------------------

export function checkPuzzles(tree: Tree, sink: Sink): void {
  for (const { loaded } of lessonEntries(tree)) {
    loaded.value.steps.forEach((step, i) => {
      if (step.kind !== 'build') return;
      for (const message of validatePuzzle(step.puzzle)) report(sink, loaded, ['steps', i, 'puzzle'], message);
    });
  }
  for (const mock of validMocks(tree)) {
    mock.value.steps.forEach((step, i) => {
      const { exercise } = step;
      if (exercise.type === 'order') {
        for (const message of validatePuzzle(exercise.puzzle)) {
          report(sink, mock, ['steps', i, 'exercise', 'puzzle'], message);
        }
      } else if (exercise.type === 'api') {
        exercise.endpoints.forEach((endpoint, j) => {
          for (const message of validatePuzzle(endpoint.puzzle)) {
            report(sink, mock, ['steps', i, 'exercise', 'endpoints', j, 'puzzle'], message);
          }
        });
      }
    });
  }
}

// ---------------------------------------------------------------------------
// Check 8: markdown and figure placement
// ---------------------------------------------------------------------------

/** A field the schema tags as inline text, body markdown, or a figure reference. */
type Field = {
  path: YamlPath;
  role: 'inline' | 'md' | 'figure';
  value: unknown;
  /** True for a step or question `body`, the only place a figure line can go. */
  placeable: boolean;
};

type ZSchema = z.core.$ZodType;
type Def = {
  type: string;
  innerType?: ZSchema;
  in?: ZSchema;
  shape?: Record<string, ZSchema>;
  element?: ZSchema;
  items?: ZSchema[];
  valueType?: ZSchema;
  options?: ZSchema[];
  discriminator?: string;
};

const WRAPPERS = new Set(['optional', 'nullable', 'default', 'prefault', 'nonoptional', 'readonly', 'catch']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Whether `candidate` (an object, or a union of objects) accepts `value` for the discriminator `key`. */
function acceptsTag(candidate: ZSchema, key: string, value: unknown): boolean {
  const def = candidate._zod.def as unknown as Def;
  if (def.type === 'union') return (def.options ?? []).some((option) => acceptsTag(option, key, value));
  const tag = def.shape?.[key];
  return tag !== undefined && isRecord(value) && z.safeParse(tag, value[key]).success;
}

/** The option of a union that `value` matches (a plain union is tried option by option). */
function pickOption(def: Def, value: unknown): ZSchema | undefined {
  const key = def.discriminator;
  return (def.options ?? []).find((option) =>
    key === undefined ? z.safeParse(option, value).success : acceptsTag(option, key, value),
  );
}

/**
 * Walks `schema` alongside the parsed `value` and lists every field tagged with a `role` in
 * `common.ts` (`inline`, `md`, `figure`). A step or question `body` that sits beside a `figure`
 * or `figures` field is marked placeable. Walking the schema keeps this from drifting.
 */
export function collectFields(
  schema: ZSchema,
  value: unknown,
  path: (string | number)[] = [],
  placeable = false,
  out: Field[] = [],
): Field[] {
  const role = z.globalRegistry.get(schema)?.role;
  if ((role === 'inline' || role === 'md') && typeof value === 'string') {
    out.push({ path, role, value, placeable });
  } else if (role === 'figure' && isRecord(value)) {
    out.push({ path, role, value, placeable: false });
  }

  const def = schema._zod.def as unknown as Def;
  if (WRAPPERS.has(def.type) && def.innerType) {
    collectFields(def.innerType, value, path, placeable, out);
  } else if (def.type === 'pipe' && def.in) {
    collectFields(def.in, value, path, placeable, out);
  } else if (def.type === 'object' && def.shape && isRecord(value)) {
    const withFigures = 'body' in def.shape && ('figure' in def.shape || 'figures' in def.shape);
    for (const [key, child] of Object.entries(def.shape)) {
      if (key in value) collectFields(child, value[key], [...path, key], withFigures && key === 'body', out);
    }
  } else if (def.type === 'array' && def.element && Array.isArray(value)) {
    const element = def.element;
    value.forEach((item, i) => collectFields(element, item, [...path, i], false, out));
  } else if (def.type === 'tuple' && def.items && Array.isArray(value)) {
    def.items.forEach((item, i) => collectFields(item, value[i], [...path, i], false, out));
  } else if (def.type === 'record' && def.valueType && isRecord(value)) {
    for (const [key, item] of Object.entries(value)) collectFields(def.valueType, item, [...path, key], false, out);
  } else if (def.type === 'union' && def.options) {
    const option = pickOption(def, value);
    if (option) collectFields(option, value, path, placeable, out);
  }
  return out;
}

const fieldCache = new WeakMap<object, Field[]>();

function fieldsOf(loaded: Ok<unknown>): Field[] {
  let fields = fieldCache.get(loaded);
  if (!fields) {
    fields = collectFields(loaded.schema, loaded.value);
    fieldCache.set(loaded, fields);
  }
  return fields;
}

function allLoaded(tree: Tree): Ok<unknown>[] {
  const files: Loaded<unknown>[] = [];
  const push = (loaded: Loaded<unknown> | null) => {
    if (loaded) files.push(loaded);
  };
  push(tree.path);
  for (const course of tree.courses) {
    push(course.loaded);
    for (const unit of course.units) {
      push(unit.loaded);
      for (const lesson of unit.lessons) push(lesson.loaded);
    }
  }
  for (const mock of tree.mocks) push(mock.loaded);
  push(tree.faq);
  return files.flatMap((l) => (ok(l) ? [ok(l) as Ok<unknown>] : []));
}

/** The indent of the map or list item that holds the value at `path` (0-based columns). */
function parentIndent(loaded: Loaded<unknown>, path: YamlPath, loc: { line: number; column: number }): number {
  if (typeof path[path.length - 1] === 'string') return loaded.doc.locate(path, 'key').column - 1;
  const before = (loaded.lines[loc.line - 1] ?? '').slice(0, loc.column - 1);
  return Math.max(0, before.lastIndexOf('-'));
}

/**
 * Where a markdown error lands: exactly inside a `|` block, at the value's first text line for other scalars. A `>`
 * folded block joins its lines, so its errors land on its first text line (the line after the `>`).
 */
function placeMdError(loaded: Loaded<unknown>, path: YamlPath, error: MdError): { line: number; column: number } {
  const loc = loaded.doc.locate(path);
  const isLiteral = loaded.lines[loc.line - 1]?.[loc.column - 1] === '|' && loc.contentLine > loc.line;
  if (!isLiteral) return { line: loc.contentLine, column: loc.column };
  const header = (loaded.lines[loc.line - 1] ?? '').slice(loc.column - 1);
  const explicit = /^\|(?:[+-]?([1-9])|([1-9])[+-]?)?(?:\s|$)/.exec(header);
  const digit = Number(explicit?.[1] ?? explicit?.[2] ?? 0);
  let indent: number;
  if (digit > 0) {
    // `|2`: the content starts `digit` columns past the parent's indent, so retained spaces count as text.
    const parent = parentIndent(loaded, path, loc);
    indent = parent + digit;
  } else {
    const firstText = loaded.lines.slice(loc.contentLine - 1).find((line) => line.trim() !== '') ?? '';
    indent = firstText.length - firstText.trimStart().length;
  }
  return { line: loc.contentLine + error.line - 1, column: error.column + indent };
}

function figureKeys(blocks: readonly MdBlock[]): (string | null)[] {
  return blocks.flatMap((block): (string | null)[] =>
    block.t === 'figure' ? [block.key] : block.t === 'card' ? figureKeys(block.blocks) : [],
  );
}

export function checkMarkdown(tree: Tree, sink: Sink): void {
  for (const loaded of allLoaded(tree)) {
    const bodies = new Map<string, MdBlock[]>();
    const fields = fieldsOf(loaded);

    for (const field of fields) {
      if (field.role === 'figure' || typeof field.value !== 'string') continue;
      let errors: MdError[];
      if (field.role === 'inline') {
        errors = parseInline(field.value).errors;
      } else {
        const parsed = parseMarkdown(field.value);
        errors = parsed.errors;
        if (field.placeable) bodies.set(field.path.join('.'), parsed.blocks);
        else if (figureKeys(parsed.blocks).length > 0) {
          report(sink, loaded, field.path, 'A figure can only be placed in a step or question body.');
        }
      }
      for (const error of errors) {
        const { line, column } = placeMdError(loaded, field.path, error);
        sink.push({ severity: 'error', file: loaded.file, line, column, message: error.message });
      }
    }

    // Figure placement: every object with a `body` beside `figure` or `figures`.
    for (const field of fields) {
      if (!field.placeable) continue;
      const parentPath = field.path.slice(0, -1);
      checkPlacement(sink, loaded, parentPath, field.path, bodies.get(field.path.join('.')) ?? []);
    }
    for (const field of fields) {
      // A body that is absent leaves `figures` entries unplaced; the field list holds no entry for it.
      if (field.role !== 'figure' || field.path[field.path.length - 2] !== 'figures') continue;
      const bodyPath = [...field.path.slice(0, -2), 'body'];
      if (bodies.has(bodyPath.join('.'))) continue;
      const key = String(field.path[field.path.length - 1]);
      report(sink, loaded, field.path, unplacedMessage(key), 'error', 'key');
    }
  }
}

function unplacedMessage(key: string): string {
  return `Figure "${key}" is listed under figures but never placed. Add [[figure:${key}]] to the body.`;
}

function checkPlacement(
  sink: Sink,
  loaded: Ok<unknown>,
  parentPath: YamlPath,
  bodyPath: YamlPath,
  blocks: readonly MdBlock[],
): void {
  const parent = valueAt(loaded.value, parentPath);
  if (!isRecord(parent)) return;
  const figures = isRecord(parent.figures) ? parent.figures : {};
  const keys = figureKeys(blocks);
  const main = keys.filter((k) => k === null).length;
  const placed = new Map<string, number>();
  for (const key of keys) if (key !== null) placed.set(key, (placed.get(key) ?? 0) + 1);

  if (main > 1) report(sink, loaded, bodyPath, '[[figure]] appears more than once. Use it once, for the main figure.');
  if (main > 0 && parent.figure === undefined) {
    report(sink, loaded, bodyPath, 'There is no figure to place here. Add a figure, or remove [[figure]].');
  }
  for (const [key, count] of placed) {
    if (!(key in figures)) report(sink, loaded, bodyPath, `Figure "${key}" isn't listed under figures.`);
    else if (count > 1) report(sink, loaded, bodyPath, `Figure "${key}" is placed more than once.`);
  }
  for (const key of Object.keys(figures)) {
    if (!placed.has(key)) report(sink, loaded, [...parentPath, 'figures', key], unplacedMessage(key), 'error', 'key');
  }
}

// ---------------------------------------------------------------------------
// Check 9: figures
// ---------------------------------------------------------------------------

/**
 * Every figure reference of every lesson as a site for the figure checks (a see step gives one per
 * frame, with the frame's props over the figure's, at that frame's `props`). A lesson that draws
 * figures but has no `figures.tsx` gets an error at its first reference.
 */
export function checkFigures(tree: Tree, sink: Sink): FigureRefSite[] {
  const sites: FigureRefSite[] = [];
  for (const { node, loaded } of lessonEntries(tree)) {
    const lessonId = loaded.value.id;
    const before = sites.length;
    for (const field of fieldsOf(loaded)) {
      if (field.role !== 'figure' || !isRecord(field.value)) continue;
      const name = String(field.value.name);
      const base = isRecord(field.value.props) ? field.value.props : {};
      const parentPath = field.path.slice(0, -1);
      const parent = valueAt(loaded.value, parentPath);
      const last = field.path[field.path.length - 1];
      if (last === 'figure' && isRecord(parent) && parent.kind === 'see' && Array.isArray(parent.frames)) {
        parent.frames.forEach((frame: unknown, j) => {
          const frameProps = isRecord(frame) && isRecord(frame.props) ? frame.props : {};
          const { line, column } = loaded.doc.locate([...parentPath, 'frames', j, 'props']);
          sites.push({ lessonId, name, props: { ...base, ...frameProps }, file: loaded.file, line, column });
        });
      } else {
        const { line, column } = loaded.doc.locate([...field.path, 'name']);
        sites.push({ lessonId, name, props: { ...base }, file: loaded.file, line, column });
      }
    }
    const first = sites[before];
    if (first && !node.hasFigures) {
      sink.push({
        severity: 'error',
        file: first.file,
        line: first.line,
        column: first.column,
        message: 'This lesson uses figures but has no figures.tsx.',
      });
    }
  }
  return sites;
}

// ---------------------------------------------------------------------------
// Check 10: example files (the file logic lives in examples.ts)
// ---------------------------------------------------------------------------

/** The code tabs for each lesson that has an example step (null when it has none or something is wrong). */
export function checkExamples(tree: Tree, sink: Sink): Map<LessonNode, ExampleCode | null> {
  const code = new Map<LessonNode, ExampleCode | null>();
  for (const { node, loaded } of lessonEntries(tree)) {
    code.set(
      node,
      checkLessonExamples(loaded.value, node.absDir, (path, message) => report(sink, loaded, path, message)),
    );
  }
  return code;
}

// ---------------------------------------------------------------------------
// Check 11: workshop mocks exist
// ---------------------------------------------------------------------------

export function checkWorkshopRefs(tree: Tree, sink: Sink): void {
  const mocks = new Set([...tree.mocks.map((m) => m.name), ...validMocks(tree).map((m) => m.value.id)]);
  for (const { loaded } of lessonEntries(tree)) {
    loaded.value.steps.forEach((step, i) => {
      if (step.kind === 'workshop' && step.tool === 'mock' && step.ref !== undefined && !mocks.has(step.ref)) {
        report(sink, loaded, ['steps', i, 'ref'], `Mock "${step.ref}" doesn't exist. Add mocks/${step.ref}.yaml.`);
      }
    });
  }
}

// ---------------------------------------------------------------------------
// Check 12: the diagnostic covers every lesson
// ---------------------------------------------------------------------------

export function checkDiagnostics(tree: Tree, sink: Sink): void {
  for (const course of tree.courses) {
    for (const unit of course.units) {
      const loaded = ok(unit.loaded);
      if (!loaded) continue;
      const { questions } = loaded.value.diagnostic;
      const lessons = loaded.value.lessons.length;
      if (questions < lessons) {
        report(
          sink,
          loaded,
          ['diagnostic', 'questions'],
          `The diagnostic asks ${plural(questions, 'question', 'questions')} but the unit has ${plural(lessons, 'lesson', 'lessons')}. It needs at least one per lesson.`,
        );
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Check 13: enough questions for a Test yourself challenge (warnings)
// ---------------------------------------------------------------------------

const TEST_YOURSELF_NEEDS = 60;

export function checkTestYourself(tree: Tree, sink: Sink): void {
  const warn = (loaded: Ok<{ id: string }> | null, what: string, count: number) => {
    if (!loaded || count >= TEST_YOURSELF_NEEDS) return;
    reportAtTop(
      sink,
      loaded,
      `Test yourself: ${what} "${loaded.value.id}" has ${plural(count, 'question', 'questions')}. A 30-question challenge with no repeats needs ${TEST_YOURSELF_NEEDS}.`,
      'warning',
    );
  };
  let total = 0;
  for (const course of tree.courses) {
    let courseTotal = 0;
    for (const unit of course.units) {
      let unitTotal = 0;
      for (const lesson of unit.lessons) {
        const loaded = ok(lesson.loaded);
        if (loaded) unitTotal += lessonQuestions(loaded.value).length;
      }
      warn(ok(unit.loaded), 'unit', unitTotal);
      courseTotal += unitTotal;
    }
    warn(ok(course.loaded), 'course', courseTotal);
    total += courseTotal;
  }
  warn(ok(tree.path), 'path', total);
}

// ---------------------------------------------------------------------------
// Check 14: no giveaways
// ---------------------------------------------------------------------------

/** "All of the above" or "None of the above", once markdown marks, spacing, case, and end punctuation are set aside. */
const VAGUE_OPTION = /^(all|none) of the above$/;

function isVagueOption(text: string): boolean {
  const plain = text
    .replace(/\*|`/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/[\p{P}\s]+$/u, '');
  return VAGUE_OPTION.test(plain);
}
const LONG_ANSWER_RATIO = 1.25;
const LONGEST_SHARE = 1 / 3;
const TRUE_SHARE: readonly [number, number] = [0.3, 0.7];

type ChoiceOption = { id: string; text: string };

function rightOptionIndex(options: readonly ChoiceOption[], answer: string): number {
  return options.findIndex((o) => o.id === answer);
}

export function checkGiveaways(tree: Tree, sink: Sink): void {
  for (const mock of validMocks(tree)) {
    mock.value.steps.forEach((step, i) => {
      const { exercise } = step;
      const groups =
        exercise.type === 'choice'
          ? [{ path: ['steps', i, 'exercise'], options: exercise.options }]
          : exercise.type === 'deep-dives'
            ? exercise.items.map((item, k) => ({ path: ['steps', i, 'exercise', 'items', k], options: item.options }))
            : [];
      for (const { path, options } of groups) {
        options.forEach((option, j) => {
          if (isVagueOption(option.text)) {
            report(sink, mock, [...path, 'options', j, 'text'], `"${option.text.trim()}" isn't allowed as an option. Name the option instead.`);
          }
        });
      }
    });
  }
  for (const { loaded } of lessonEntries(tree)) {
    const lesson = loaded.value;
    const questions = lessonQuestions(lesson);

    // "All of the above" and "None of the above", in checks, their `again` variants, and the pool.
    const variants = [
      ...questions.map((q) => ({ path: q.path, question: q.question as { format: string } })),
      ...lesson.steps.flatMap((step, i) =>
        step.kind === 'check' ? [{ path: ['steps', i, 'again'], question: step.again }] : [],
      ),
    ];
    for (const { path, question } of variants) {
      if (question.format !== 'choice') continue;
      const { options } = question as unknown as { options: ChoiceOption[] };
      options.forEach((option, i) => {
        if (isVagueOption(option.text)) {
          report(sink, loaded, [...path, 'options', i, 'text'], `"${option.text.trim()}" isn't allowed as an option. Name the option instead.`);
        }
      });
    }

    let choiceCount = 0;
    let longest = 0;
    let trueFalse = 0;
    let trues = 0;
    for (const { id, path, question } of questions) {
      if (question.format === 'truefalse') {
        trueFalse++;
        if (question.answer) trues++;
      }
      if (question.format !== 'choice') continue;
      choiceCount++;
      const right = rightOptionIndex(question.options, question.answer);
      const rightText = question.options[right]?.text;
      if (rightText === undefined) continue;
      const others = question.options.filter((_, i) => i !== right).map((o) => o.text.length);
      const longestOther = Math.max(...others);
      if (rightText.length > longestOther) longest++;
      if (rightText.length > longestOther * LONG_ANSWER_RATIO) {
        report(
          sink,
          loaded,
          [...path, 'options', right, 'text'],
          `Question "${id}": the right answer is much longer than the others, which gives it away.`,
          'warning',
        );
      }
    }

    if (choiceCount > 0 && longest > choiceCount * LONGEST_SHARE) {
      report(
        sink,
        loaded,
        ['pool'],
        `The right answer is the longest option in ${longest} of ${choiceCount} multiple-choice questions. Keep it to a third or fewer, so length doesn't give the answer away.`,
        'error',
        'key',
      );
    }
    if (questions.length > 0 && choiceCount === questions.length) {
      report(
        sink,
        loaded,
        ['pool'],
        'Every question here is multiple choice. Use true or false or matching where they fit better.',
        'warning',
        'key',
      );
    }
    if (trueFalse >= 4 && (trues < trueFalse * TRUE_SHARE[0] || trues > trueFalse * TRUE_SHARE[1])) {
      report(
        sink,
        loaded,
        ['pool'],
        `${trues} of ${trueFalse} true or false questions are true. Keep it between 30% and 70% true, so guessing one way doesn't work.`,
        'warning',
        'key',
      );
    }
  }
}
