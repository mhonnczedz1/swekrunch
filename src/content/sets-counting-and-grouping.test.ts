// @vitest-environment node
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadIsolatedLessons } from './build/isolated-lessons.ts';
import { formatIssue } from './build/issues.ts';
import { lessonTextIssues } from './lesson-text.ts';
import { checkOrder, validatePuzzle } from './puzzle-rules.ts';
import type { Puzzle, Step } from './schema/index.ts';
import type { BuiltLesson, ContentBundle, LessonQuestion } from './types.ts';

const UNIT_DIR = resolve(import.meta.dirname, '../../content/courses/data-structures/hash-maps');
const LESSON_DIR = resolve(UNIT_DIR, 'sets-counting-and-grouping');
const LESSON_ONE_DIR = resolve(UNIT_DIR, 'how-hashing-works');
const LESSON_ID = 'sets-counting-and-grouping';

const loaded = loadIsolatedLessons([LESSON_DIR]);

/** The lesson, or a failure that says why it did not load (so a missing lesson.yaml reads as that). */
function getLoaded(): { bundle: ContentBundle; lesson: BuiltLesson } {
  const { bundle, issues } = loaded;
  if (bundle === null) {
    const errors = issues.filter((i) => i.severity === 'error').map(formatIssue);
    throw new Error(`Sets, counting, and grouping did not load:\n${errors.join('\n')}`);
  }
  return { bundle, lesson: bundle.lessons[0] as BuiltLesson };
}
const getLesson = (): BuiltLesson => getLoaded().lesson;

function stepOf<K extends Step['kind']>(lesson: BuiltLesson, id: string, kind: K): Extract<Step, { kind: K }> {
  const found = lesson.steps.find((s) => s.id === id);
  if (found?.kind !== kind) throw new Error(`Step "${id}" is ${found === undefined ? 'missing' : `a ${found.kind} step`}, not a ${kind} step.`);
  return found as Extract<Step, { kind: K }>;
}

// ---------------------------------------------------------------------------
// The contract, straight from the plan's Lesson 3 section
// ---------------------------------------------------------------------------

const STEPS: [string, string][] = [
  ['hook', 'hook'],
  ['sets', 'explain'],
  ['first-repeat', 'build'],
  ['counting', 'explain'],
  ['scg-check-1', 'check'],
  ['grouping', 'see'],
  ['scg-check-2', 'check'],
  ['iteration-order', 'explain'],
  ['scg-check-3', 'check'],
  ['tally-and-group', 'example'],
  ['point-keys', 'probe'],
  ['seen-it-use-a-set', 'rule'],
];

const CONCEPTS = ['picking-a-structure', 'sets', 'counting', 'grouping', 'iteration-order', 'composite-keys'];

// id, concept, difficulty, format. Checks first (step order), then the pool, as the loader lists them.
const POOL: [string, string, 1 | 2 | 3, string][] = [
  ['scg-check-1', 'counting', 1, 'choice'],
  ['scg-check-2', 'grouping', 2, 'choice'],
  ['scg-check-3', 'iteration-order', 2, 'choice'],
  ['scg-pool-1', 'picking-a-structure', 1, 'match'],
  ['scg-pool-2', 'picking-a-structure', 2, 'choice'],
  ['scg-pool-3', 'picking-a-structure', 3, 'truefalse'],
  ['scg-pool-4', 'sets', 1, 'truefalse'],
  ['scg-pool-5', 'sets', 1, 'choice'],
  ['scg-pool-6', 'sets', 2, 'choice'],
  ['scg-pool-7', 'iteration-order', 3, 'choice'],
  ['scg-pool-8', 'counting', 1, 'choice'],
  ['scg-pool-9', 'counting', 2, 'choice'],
  ['scg-pool-10', 'counting', 2, 'choice'],
  ['scg-pool-11', 'counting', 2, 'truefalse'],
  ['scg-pool-12', 'grouping', 1, 'choice'],
  ['scg-pool-13', 'grouping', 2, 'choice'],
  ['scg-pool-14', 'grouping', 3, 'match'],
  ['scg-pool-15', 'iteration-order', 1, 'truefalse'],
  ['scg-pool-16', 'iteration-order', 3, 'truefalse'],
  ['scg-pool-17', 'composite-keys', 1, 'choice'],
  ['scg-pool-18', 'composite-keys', 2, 'choice'],
  ['scg-pool-19', 'composite-keys', 3, 'choice'],
];

/** The right answer of every true or false question. */
const TRUE_FALSE: Record<string, boolean> = {
  'scg-pool-3': false,
  'scg-pool-4': true,
  'scg-pool-11': true,
  'scg-pool-15': false,
  'scg-pool-16': true,
};

/**
 * What the right option of each multiple-choice question must say, as a loose pattern (the wording is the
 * writer's). Only the right option is tested; the wrong ones are the fact-checker's and the reviewer's.
 */
const RIGHT_OPTION: Record<string, RegExp> = {
  'scg-check-1': /\b3\b/,
  'scg-check-2': /oak[\s\S]*elm[\s\S]*fir/i,
  'scg-check-3': /unspecified|vari|random|on purpose|not (guaranteed|defined|fixed)|no (guaranteed|defined|fixed|promised) order/i,
  'scg-pool-2': /sort|tree/i,
  'scg-pool-5': /struct\s*\{\s*\}|bool/,
  'scg-pool-6': /["']b["'],\s*["']a["'],\s*["']c["']/,
  'scg-pool-7': /no (guaranteed|defined|fixed|promised)? ?order|unspecified|not guaranteed|arbitrary|no order/i,
  'scg-pool-8': /oak[\s\S]*\b2\b[\s\S]*elm[\s\S]*\b1\b/i,
  'scg-pool-9': /KeyError/,
  'scg-pool-10': /NaN/,
  'scg-pool-12': /list|array/i,
  'scg-pool-13': /\bnil\b|works|succeeds|fine|no (error|panic)/i,
  'scg-pool-17': /\(\s*2,\s*3\s*\)/,
  'scg-pool-18': /undefined/,
  'scg-pool-19': /123/,
};

const FIGURE_NAMES = ['bins', 'setVsMap', 'tallyTable', 'wordList', 'groupRows', 'orderRuns', 'trace', 'pointKeys', 'seenSet'];

/** step ID -> the figure name the step draws (a build step draws none). */
const STEP_FIGURES: Record<string, string | null> = {
  hook: 'bins',
  sets: 'setVsMap',
  'first-repeat': null,
  counting: 'tallyTable',
  'scg-check-1': 'wordList',
  grouping: 'groupRows',
  'scg-check-2': 'wordList',
  'iteration-order': 'orderRuns',
  'scg-check-3': 'orderRuns',
  'tally-and-group': 'trace',
  'point-keys': 'pointKeys',
  'seen-it-use-a-set': 'seenSet',
};

const CHECK_ONE_WORDS = ['oak', 'elm', 'oak', 'ash', 'oak'];
const CHECK_TWO_WORDS = ['oak', 'pine', 'elm', 'fir', 'birch'];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type Example = {
  tally: (words: string[]) => Map<string, number>;
  groupByLength: (words: string[]) => Map<number, string[]>;
};
let exampleModule: Promise<Example> | undefined;
/** The JavaScript example, loaded dynamically so typecheck needs no types for the .js file. */
function example(): Promise<Example> {
  exampleModule ??= import(pathToFileURL(resolve(LESSON_DIR, 'examples/javascript/solution.js')).href) as Promise<Example>;
  return exampleModule;
}

const sortedEntries = <K extends string | number, V>(map: Map<K, V>): [K, V][] =>
  [...map.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

function referenceGroups(words: string[]): [number, string[]][] {
  const groups = new Map<number, string[]>();
  for (const word of words) groups.set(word.length, [...(groups.get(word.length) ?? []), word]);
  return sortedEntries(groups);
}

function referenceTally(words: string[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return sortedEntries(counts);
}

const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every((v) => typeof v === 'string');

function permutations<T>(items: T[]): T[][] {
  return items.length === 0 ? [[]] : items.flatMap((item, i) => permutations(items.filter((_, j) => j !== i)).map((rest) => [item, ...rest]));
}

/** Every string in a value. */
function* allStrings(value: unknown): Generator<string> {
  if (typeof value === 'string') yield value;
  else if (Array.isArray(value)) for (const item of value) yield* allStrings(item);
  else if (typeof value === 'object' && value !== null) for (const item of Object.values(value)) yield* allStrings(item);
}

type ChoiceQuestion = Extract<LessonQuestion, { format: 'choice' }>;
const choiceQuestions = (lesson: BuiltLesson): ChoiceQuestion[] =>
  lesson.questionPool.filter((q): q is ChoiceQuestion => q.format === 'choice');
const rightOption = (q: { options: { id: string; text: string }[]; answer: string }): string =>
  q.options.find((o) => o.id === q.answer)?.text ?? '';

/** Every question the lesson holds, in one list: the pool (checks included) and each check's `again`. */
function everyQuestion(lesson: BuiltLesson): { id: string; question: unknown }[] {
  const again = lesson.steps.flatMap((s) => (s.kind === 'check' ? [{ id: `${s.id}:again`, question: s.again }] : []));
  return [...lesson.questionPool.map((q) => ({ id: q.id, question: q as unknown })), ...again];
}

// ---------------------------------------------------------------------------
// Controls: they pass before lesson.yaml exists, so a bug in this file cannot pose as "the lesson is missing"
// ---------------------------------------------------------------------------

describe('Sets, counting, and grouping: test harness controls', () => {
  it('finds the lesson folder with its example files, and the loader reports a lesson.yaml problem only', () => {
    // After lesson.yaml exists this passes by having no errors at all; before, every error is about lesson.yaml.
    for (const issue of loaded.issues.filter((i) => i.severity === 'error')) {
      expect(issue.file, formatIssue(issue)).toMatch(/sets-counting-and-grouping\/lesson\.yaml$/);
    }
  });

  it('reads the JavaScript example the way the plan says it behaves', async () => {
    const { tally, groupByLength } = await example();
    expect(sortedEntries(tally(CHECK_ONE_WORDS))).toEqual([['ash', 1], ['elm', 1], ['oak', 3]]);
    expect(tally(CHECK_ONE_WORDS).size).toBe(3);
    expect(tally([]).size).toBe(0);
    expect(sortedEntries(groupByLength(CHECK_TWO_WORDS))).toEqual([
      [3, ['oak', 'elm', 'fir']],
      [4, ['pine']],
      [5, ['birch']],
    ]);
    expect(sortedEntries(groupByLength(CHECK_TWO_WORDS))).toEqual(referenceGroups(CHECK_TWO_WORDS));
    expect(sortedEntries(tally(CHECK_ONE_WORDS))).toEqual(referenceTally(CHECK_ONE_WORDS));
  });

  it('runs on a Node that has Map.groupBy and Object.groupBy, which the lesson names', () => {
    const groupBy = Map as unknown as { groupBy: (items: string[], key: (w: string) => number) => Map<number, string[]> };
    expect(sortedEntries(groupBy.groupBy(CHECK_TWO_WORDS, (w) => w.length))).toEqual(referenceGroups(CHECK_TWO_WORDS));
    expect(typeof (Object as unknown as { groupBy: unknown }).groupBy).toBe('function');
  });

  it('judges the plan\'s own first-repeat puzzle: one valid order, a, b, d, c, e fails on d, each distractor fails', () => {
    // The plan's blocks and rules, written out here, to prove the helpers below behave before lesson.yaml exists.
    const why = 'Reason.';
    const puzzle: Puzzle = {
      prompt: 'Order it.',
      blocks: [
        { id: 'a', text: 'seen = empty set', indent: 0 },
        { id: 'b', text: 'for each item in items', indent: 0 },
        { id: 'c', text: 'if item is in seen, return item', indent: 1 },
        { id: 'd', text: 'add item to seen', indent: 1 },
        { id: 'e', text: 'return nothing', indent: 0 },
        { id: 'f', text: 'if item is in items, return item', indent: 1, distractor: why },
        { id: 'g', text: 'remove item from seen', indent: 1, distractor: why },
      ],
      rules: [
        { type: 'first', block: 'a', why },
        { type: 'indent', block: 'c', parent: 'b', why },
        { type: 'indent', block: 'd', parent: 'b', why },
        { type: 'before', a: 'c', b: 'd', why },
        { type: 'last', block: 'e', why },
      ],
      answer: ['a', 'b', 'c', 'd', 'e'],
      hints: ['One.', 'Two.'],
    };
    expect(validatePuzzle(puzzle)).toEqual([]);
    const valid = permutations(['a', 'b', 'c', 'd', 'e']).filter((o) => checkOrder(puzzle, o).ok);
    expect(valid).toEqual([['a', 'b', 'c', 'd', 'e']]);
    expect(checkOrder(puzzle, ['a', 'b', 'd', 'c', 'e'])).toMatchObject({ ok: false, reason: 'rule', highlight: 'd' });
    expect(checkOrder(puzzle, ['a', 'b', 'c', 'd', 'e', 'f'])).toMatchObject({ ok: false, reason: 'distractor', highlight: 'f' });
    expect(checkOrder(puzzle, ['a', 'b', 'c', 'd', 'e', 'g'])).toMatchObject({ ok: false, reason: 'distractor', highlight: 'g' });
  });

  it('has a pool table of 22 questions: 5 at difficulty 3, 5 true or false (3 true), 2 matching, 15 multiple choice', () => {
    expect(POOL).toHaveLength(22);
    expect(POOL.filter((p) => p[2] === 3)).toHaveLength(5);
    expect(POOL.filter((p) => p[3] === 'truefalse')).toHaveLength(5);
    expect(Object.values(TRUE_FALSE).filter(Boolean)).toHaveLength(3);
    expect(POOL.filter((p) => p[3] === 'match')).toHaveLength(2);
    expect(POOL.filter((p) => p[3] === 'choice')).toHaveLength(15);
    expect(new Set(POOL.map((p) => p[1]))).toEqual(new Set(CONCEPTS));
  });
});

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

describe('Sets, counting, and grouping: loading', () => {
  it('loads with no errors, and only Test yourself warnings', () => {
    getLoaded();
    expect(loaded.issues.filter((i) => i.severity === 'error').map(formatIssue)).toEqual([]);
    expect(loaded.issues.filter((i) => i.severity === 'warning' && !i.message.startsWith('Test yourself')).map(formatIssue)).toEqual([]);
  });

  it('loads together with How hashing works in one unit, with no ID clashes', () => {
    const { bundle, issues } = loadIsolatedLessons([LESSON_ONE_DIR, LESSON_DIR]);
    expect(issues.filter((i) => i.severity === 'error').map(formatIssue)).toEqual([]);
    expect(issues.filter((i) => i.severity === 'warning' && !i.message.startsWith('Test yourself')).map(formatIssue)).toEqual([]);
    if (bundle === null) throw new Error('The two lessons did not load together.');
    expect(bundle.lessons.map((l) => l.id)).toEqual(['how-hashing-works', LESSON_ID]);
    const questionIds = bundle.lessons.flatMap((l) => l.questionPool.map((q) => q.id));
    expect(new Set(questionIds).size).toBe(questionIds.length);
    expect(questionIds).toHaveLength(44);
    const ruleIds = bundle.lessons.flatMap((l) => l.steps.filter((s) => s.kind === 'rule').map((s) => s.id));
    expect(ruleIds).toEqual(['hash-then-mod', 'seen-it-use-a-set']);
  });

  it('has the step IDs and kinds from the plan', () => {
    expect(getLesson().steps.map((s) => [s.id, s.kind])).toEqual(STEPS);
  });

  it('teaches the six concepts', () => {
    expect(getLesson().concepts.map((c) => c.id)).toEqual(CONCEPTS);
  });

  it('marks the rule step as a spot', () => {
    const rule = stepOf(getLesson(), 'seen-it-use-a-set', 'rule');
    expect(rule.spot).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Questions
// ---------------------------------------------------------------------------

describe('Sets, counting, and grouping: questions', () => {
  it('has the 22 pool questions with the planned concept, difficulty, and format', () => {
    expect(getLesson().questionPool.map((q) => [q.id, q.concept, q.difficulty, q.format])).toEqual(POOL);
  });

  it('has the 3 checks first, in step order, and 19 pool questions after them', () => {
    const pool = getLesson().questionPool;
    expect(pool.filter((q) => q.from === 'check').map((q) => q.id)).toEqual(['scg-check-1', 'scg-check-2', 'scg-check-3']);
    expect(pool.filter((q) => q.from === 'pool')).toHaveLength(19);
  });

  it('covers every concept with at least 3 questions and has at least 3 at difficulty 3', () => {
    const pool = getLesson().questionPool;
    for (const id of CONCEPTS) expect(pool.filter((q) => q.concept === id).length, id).toBeGreaterThanOrEqual(3);
    expect(pool.filter((q) => q.difficulty === 3).length).toBeGreaterThanOrEqual(3);
  });

  it('gives nothing away by length (the loader\'s own check)', () => {
    expect(loaded.issues.filter((i) => /gives it away|longest option/.test(i.message))).toEqual([]);
  });

  it('has at least 3 common questions', () => {
    expect(getLesson().questions.length).toBeGreaterThanOrEqual(3);
  });

  it('gives all three checks an again variant and two hints', () => {
    const lesson = getLesson();
    for (const id of ['scg-check-1', 'scg-check-2', 'scg-check-3']) {
      const check = stepOf(lesson, id, 'check');
      expect(check.again.question.length, id).toBeGreaterThan(0);
      expect(check.again.question, id).not.toBe(check.question);
      expect(check.hints, id).toHaveLength(2);
    }
  });

  it('gives the true or false questions the planned answers', () => {
    const pool = getLesson().questionPool;
    for (const [id, answer] of Object.entries(TRUE_FALSE)) {
      const q = pool.find((p) => p.id === id);
      expect(q?.format, id).toBe('truefalse');
      expect(q?.format === 'truefalse' && q.answer, id).toBe(answer);
    }
  });

  it('makes the right option of each multiple-choice question say what the plan says', () => {
    const pool = choiceQuestions(getLesson());
    for (const [id, pattern] of Object.entries(RIGHT_OPTION)) {
      const q = pool.find((p) => p.id === id);
      expect(q, id).toBeDefined();
      if (q) expect(rightOption(q), id).toMatch(pattern);
    }
    expect(pool.map((q) => q.id).sort()).toEqual(Object.keys(RIGHT_OPTION).sort());
  });

  it('pairs the Python, JavaScript, and Go grouping idioms in scg-pool-14', () => {
    const q = getLesson().questionPool.find((p) => p.id === 'scg-pool-14');
    if (q?.format !== 'match') throw new Error('scg-pool-14 is not a match question');
    expect(q.pairs).toHaveLength(3);
    const idioms: [RegExp, RegExp][] = [
      [/python/i, /defaultdict\(\s*list\s*\)/],
      [/javascript|\bjs\b/i, /Map\.groupBy/],
      [/\bgo\b/i, /append/],
    ];
    for (const [language, idiom] of idioms) {
      const pair = q.pairs.find((p) => language.test(p.left));
      expect(pair, String(language)).toBeDefined();
      expect(pair?.right, String(language)).toMatch(idiom);
    }
  });

  it('matches the four ways to pick a structure in scg-pool-1: set, counts, lists, and a plain list', () => {
    const q = getLesson().questionPool.find((p) => p.id === 'scg-pool-1');
    if (q?.format !== 'match') throw new Error('scg-pool-1 is not a match question');
    expect(q.pairs).toHaveLength(4);
    const rights = q.pairs.map((p) => p.right);
    expect(rights.filter((r) => /\bset\b/i.test(r))).toHaveLength(1);
    expect(rights.filter((r) => /count/i.test(r))).toHaveLength(1);
    expect(rights.filter((r) => /\blists?\b|array/i.test(r))).toHaveLength(2);
    expect(rights.filter((r) => /map|group|count|set/i.test(r))).toHaveLength(3);
  });
});

describe('Sets, counting, and grouping: no giveaways', () => {
  it('makes the right option the longest in at most 4 of the multiple-choice questions', () => {
    const choices = choiceQuestions(getLesson());
    const longest = choices.filter((q) => {
      const right = rightOption(q).length;
      return q.options.every((o) => o.id === q.answer || o.text.length < right);
    });
    expect(longest.map((q) => q.id).length, longest.map((q) => q.id).join(', ')).toBeLessThanOrEqual(4);
  });

  it('keeps true or false from leaning one way, and spreads the right letter around', () => {
    const lesson = getLesson();
    const tf = lesson.questionPool.filter((q) => q.format === 'truefalse');
    const trues = tf.filter((q) => q.format === 'truefalse' && q.answer).length;
    expect(trues).toBeGreaterThan(0);
    expect(trues).toBeLessThan(tf.length);

    const letters = choiceQuestions(lesson).map((q) => q.answer);
    expect(new Set(letters).size).toBeGreaterThanOrEqual(3);
    for (const letter of new Set(letters)) {
      expect(letters.filter((l) => l === letter).length, `answer ${letter}`).toBeLessThanOrEqual(Math.ceil(letters.length * 0.6));
    }
  });

  it('has no "all of the above" or "none of the above" in any option, including the again variants', () => {
    const lesson = getLesson();
    for (const { id, question } of everyQuestion(lesson)) {
      for (const text of allStrings(question)) {
        expect(text, id).not.toMatch(/\b(all|none|both|neither) of the (above|these|options)\b/i);
      }
    }
  });

  it('gives every option, answer, and match a non-empty why, in the pool and in the again variants', () => {
    for (const { id, question } of everyQuestion(getLesson())) {
      const q = question as { format?: string; options?: { text: string; why: string }[]; why?: string };
      if (q.format === undefined || q.format === 'choice') {
        expect(q.options?.length, id).toBeGreaterThanOrEqual(3);
        for (const option of q.options ?? []) {
          expect(option.text.trim().length, `${id} option text`).toBeGreaterThan(0);
          expect(option.why.trim().length, `${id} option why`).toBeGreaterThan(0);
        }
      } else {
        expect((q.why ?? '').trim().length, `${id} why`).toBeGreaterThan(0);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Text and sources
// ---------------------------------------------------------------------------

describe('Sets, counting, and grouping: text and sources', () => {
  it('has no step-count or time lines, no long dashes, and a word count inside the budget', () => {
    expect(lessonTextIssues(getLesson())).toEqual([]);
  });

  it('lists at least 3 public sources, including Python, Go, and MDN or the spec', () => {
    const { sources } = getLesson();
    expect(sources.length).toBeGreaterThanOrEqual(3);
    const hosts = sources.map((s) => new URL(s.url).host);
    expect(hosts).toContain('docs.python.org');
    expect(hosts).toContain('go.dev');
    expect(hosts.some((h) => h === 'developer.mozilla.org' || h === 'tc39.es')).toBe(true);
  });

  it('never uses the keys lesson 2 gives hashes to, and never restates its thresholds', () => {
    const lesson = getLesson();
    for (const text of allStrings(lesson)) {
      expect(text, 'a key from lesson 2').not.toMatch(/^(cat|dog|owl|elk)$|(["'`])(cat|dog|owl|elk)\2/i);
      expect(text, "lesson 2's thresholds").not.toMatch(/0\.75|two[- ]thirds|\b2\/3\b/i);
    }
    for (const site of getLoaded().bundle.figureRefs.filter((s) => s.lessonId === LESSON_ID)) {
      for (const text of allStrings(site.props)) expect(text, `${site.name} props`).not.toMatch(/^(cat|dog|owl|elk)$/i);
    }
  });

  it('names the three languages\' set and missing-key idioms and the shortcut helpers somewhere in the steps', () => {
    const lesson = getLesson();
    const sets = stepOf(lesson, 'sets', 'explain').body;
    expect(sets).toMatch(/\bset\b/);
    expect(sets).toMatch(/\bSet\b/);
    expect(sets).toMatch(/struct\s*\{\s*\}/);
    const counting = stepOf(lesson, 'counting', 'explain').body;
    expect(counting).toMatch(/python/i);
    expect(counting).toMatch(/javascript/i);
    expect(counting).toMatch(/\bgo\b/i);
    const stepText = lesson.steps.flatMap((s) => [...allStrings(s)]).join('\n');
    expect(stepText).toContain('Counter');
    expect(stepText).toContain('defaultdict');
    expect(stepText).toContain('Map.groupBy');
  });

  it('has the probe ask for a point key and answer with a tuple and a separator', () => {
    const probe = stepOf(getLesson(), 'point-keys', 'probe');
    expect(probe.question + probe.body).toMatch(/point/i);
    expect(probe.answer).toMatch(/tuple/i);
    expect(probe.answer).toMatch(/separator|delimiter|comma/i);
  });
});

// ---------------------------------------------------------------------------
// The first-repeat puzzle
// ---------------------------------------------------------------------------

describe('Sets, counting, and grouping: the first-repeat puzzle', () => {
  const puzzle = (): Puzzle => stepOf(getLesson(), 'first-repeat', 'build').puzzle;
  const distractorIds = (p: Puzzle) => p.blocks.filter((b) => b.distractor !== undefined).map((b) => b.id);

  it('is valid and its answer is a, b, c, d, e', () => {
    const p = puzzle();
    expect(validatePuzzle(p)).toEqual([]);
    expect(p.answer).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(checkOrder(p, p.answer)).toEqual({ ok: true });
  });

  it('has the five real blocks, with c and d inside the loop, and two distractors', () => {
    const p = puzzle();
    const real = p.blocks.filter((b) => b.distractor === undefined);
    expect(real.map((b) => b.id).sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
    const indent = Object.fromEntries(real.map((b) => [b.id, b.indent]));
    expect(indent).toEqual({ a: 0, b: 0, c: 1, d: 1, e: 0 });
    const text = Object.fromEntries(real.map((b) => [b.id, b.text]));
    expect(text.a).toMatch(/seen/i);
    expect(text.b).toMatch(/items/i);
    expect(text.c).toMatch(/return/i);
    expect(text.c).toMatch(/seen/i);
    expect(text.d).toMatch(/add/i);
    expect(text.e).toMatch(/return/i);
    expect(distractorIds(p)).toHaveLength(2);
  });

  it('has the five rules from the plan', () => {
    const shapes = puzzle().rules.map((r) => {
      switch (r.type) {
        case 'first':
        case 'last':
          return `${r.type} ${r.block}`;
        case 'before':
        case 'adjacent':
          return `${r.type} ${r.a} ${r.b}`;
        case 'indent':
          return `indent ${r.block} in ${r.parent}`;
      }
    });
    expect(shapes.sort()).toEqual(['before c d', 'first a', 'indent c in b', 'indent d in b', 'last e']);
  });

  it('has one distractor that checks the list itself and one that removes from seen', () => {
    const p = puzzle();
    const texts = p.blocks.filter((b) => b.distractor !== undefined).map((b) => b.text);
    expect(texts.filter((t) => /\bitems\b/i.test(t) && !/remove|delete|discard/i.test(t))).toHaveLength(1);
    expect(texts.filter((t) => /remove|delete|discard/i.test(t) && /seen/i.test(t))).toHaveLength(1);
  });

  it('has exactly one valid order of the real blocks, so every swap of two blocks is rejected', () => {
    const p = puzzle();
    const real = p.blocks.filter((b) => b.distractor === undefined).map((b) => b.id);
    const valid = permutations(real).filter((o) => checkOrder(p, o).ok);
    expect(valid).toEqual([p.answer]);
  });

  it('rejects a, b, d, c, e with d highlighted', () => {
    expect(checkOrder(puzzle(), ['a', 'b', 'd', 'c', 'e'])).toMatchObject({ ok: false, reason: 'rule', highlight: 'd' });
  });

  it('rejects each of its two distractors', () => {
    const p = puzzle();
    const ids = distractorIds(p);
    expect(ids).toHaveLength(2);
    for (const id of ids) {
      expect(checkOrder(p, [...p.answer, id]), id).toMatchObject({ ok: false, reason: 'distractor', highlight: id });
    }
  });
});

// ---------------------------------------------------------------------------
// Figures: names, props, and the numbers that must agree with the example
// ---------------------------------------------------------------------------

describe('Sets, counting, and grouping: figures', () => {
  it('draws only the nine planned figures, each step with the one the plan names', () => {
    const { bundle, lesson } = getLoaded();
    const names = new Set(bundle.figureRefs.filter((s) => s.lessonId === LESSON_ID).map((s) => s.name));
    for (const name of names) expect(FIGURE_NAMES, name).toContain(name);
    for (const [id, name] of Object.entries(STEP_FIGURES)) {
      const step = lesson.steps.find((s) => s.id === id);
      const figure = step !== undefined && 'figure' in step ? step.figure : undefined;
      expect(figure?.name, id).toBe(name ?? undefined);
    }
  });

  it('gives every figure a caption', () => {
    for (const step of getLesson().steps) {
      if ('figure' in step && step.figure !== undefined) expect(step.figure.caption.trim().length, step.id).toBeGreaterThan(0);
    }
  });

  it('puts the word lists in the wordList figures of the two checks, and only the words (no answer)', () => {
    const lesson = getLesson();
    const one = stepOf(lesson, 'scg-check-1', 'check').figure;
    const two = stepOf(lesson, 'scg-check-2', 'check').figure;
    expect(one.props).toEqual({ words: CHECK_ONE_WORDS });
    expect(two.props).toEqual({ words: CHECK_TWO_WORDS });
  });

  it('checks scg-check-1 against the tally example: 3 keys, and the right option says 3', async () => {
    const { tally } = await example();
    const check = stepOf(getLesson(), 'scg-check-1', 'check');
    const words = (check.figure.props as { words: string[] }).words;
    const keys = tally(words).size;
    expect(keys).toBe(3);
    if (check.format !== 'choice') throw new Error('scg-check-1 is not multiple choice');
    expect(rightOption(check)).toContain(String(keys));
  });

  it('checks scg-check-2 against the group example: group 3 is oak, elm, fir, in input order', async () => {
    const { groupByLength } = await example();
    const check = stepOf(getLesson(), 'scg-check-2', 'check');
    const words = (check.figure.props as { words: string[] }).words;
    const group = groupByLength(words).get(3) ?? [];
    expect(group).toEqual(['oak', 'elm', 'fir']);
    if (check.format !== 'choice') throw new Error('scg-check-2 is not multiple choice');
    const right = rightOption(check);
    expect(group.map((w) => right.indexOf(w)).every((i) => i >= 0)).toBe(true);
    expect(right).not.toMatch(/pine|birch/);
  });

  it('gives each check an again variant that keeps its own figure honest, when it draws one', async () => {
    const { tally, groupByLength } = await example();
    const lesson = getLesson();
    const one = stepOf(lesson, 'scg-check-1', 'check');
    const words = one.again.figure?.props?.words;
    if (isStringArray(words)) {
      expect(words, 'again keeps the same word list').not.toEqual(CHECK_ONE_WORDS);
      expect(one.again.figure?.name).toBe('wordList');
      expect(one.again.figure?.props).toEqual({ words });
      if (one.again.format === 'choice') expect(rightOption(one.again)).toContain(String(tally(words).size));
    }
    const two = stepOf(lesson, 'scg-check-2', 'check');
    const wordsTwo = two.again.figure?.props?.words;
    if (isStringArray(wordsTwo)) {
      expect(wordsTwo, 'again keeps the same word list').not.toEqual(CHECK_TWO_WORDS);
      expect(two.again.figure?.name).toBe('wordList');
      // every word of the right option is a word of the list, in input order within its group
      if (two.again.format === 'choice') {
        const right = rightOption(two.again);
        const matching = [...groupByLength(wordsTwo).values()].filter((group) => group.every((w) => right.includes(w)));
        expect(matching.length, 'the right option lists one whole group').toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('shows the grouping frames one word at a time, and each frame groups the way the example does', async () => {
    const { groupByLength } = await example();
    const step = stepOf(getLesson(), 'grouping', 'see');
    expect(step.figure.name).toBe('groupRows');
    expect(step.frames.length).toBeGreaterThanOrEqual(4);
    const base = (step.figure.props ?? {}) as Record<string, unknown>;
    let previous: string[] = [];
    step.frames.forEach((frame, i) => {
      const props = { ...base, ...frame.props } as { words?: unknown; hot?: unknown };
      expect(isStringArray(props.words), `frame ${i} words`).toBe(true);
      const words = props.words as string[];
      if (i > 0) {
        expect(words, `frame ${i} adds one word to frame ${i - 1}`).toEqual([...previous, words[words.length - 1]]);
      }
      previous = words;
      if (props.hot !== undefined) {
        expect(Number.isInteger(props.hot) && (props.hot as number) >= 0, `frame ${i} hot`).toBe(true);
      }
      // compared as sorted entries, against the example and against a plain reference
      const grouped = sortedEntries(groupByLength(words));
      expect(grouped, `frame ${i}`).toEqual(referenceGroups(words));
      for (const [length, group] of grouped) for (const word of group) expect(word.length, `${word} in ${length}`).toBe(length);
      expect(grouped.flatMap(([, g]) => g).sort(), `frame ${i} loses no word`).toEqual([...words].sort());
    });
    const last = previous;
    expect(new Set(last.map((w) => w.length)).size, 'the last frame has at least 2 groups').toBeGreaterThanOrEqual(2);
    expect(last.length, 'the last frame has a group with 2 or more words').toBeGreaterThan(new Set(last.map((w) => w.length)).size);
  });

  it('keeps the orderRuns figures neutral in the check and open in the explain step', () => {
    const lesson = getLesson();
    const check = stepOf(lesson, 'scg-check-3', 'check').figure;
    expect(check.props).toEqual({ show: 'neutral' });
    const explain = stepOf(lesson, 'iteration-order', 'explain').figure;
    expect(explain.props).toEqual({ show: 'all' });
  });

  it('agrees with the tally example wherever a figure carries both a word list and its counts', async () => {
    const { tally } = await example();
    const { bundle } = getLoaded();
    const countKeys = ['counts', 'tally', 'rows', 'entries'];
    const asEntries = (value: unknown): [string, number][] | null => {
      if (Array.isArray(value)) {
        return value.every((v) => Array.isArray(v) && typeof v[0] === 'string' && typeof v[1] === 'number')
          ? (value as [string, number][])
          : null;
      }
      if (typeof value === 'object' && value !== null) {
        const entries = Object.entries(value);
        return entries.every(([, v]) => typeof v === 'number') ? (entries as [string, number][]) : null;
      }
      return null;
    };
    for (const site of bundle.figureRefs.filter((s) => s.lessonId === LESSON_ID)) {
      const words = site.props.words;
      if (!isStringArray(words)) continue;
      for (const key of countKeys) {
        const entries = asEntries(site.props[key]);
        if (entries === null) continue;
        expect(entries.sort(([a], [b]) => (a < b ? -1 : 1)), `${site.name}.${key} for ${words.join(' ')}`).toEqual(
          sortedEntries(tally(words)),
        );
      }
    }
  });

  it('gives every wordList and groupRows figure a list of words, wherever it is drawn', () => {
    const { bundle } = getLoaded();
    const sites = bundle.figureRefs.filter((s) => s.lessonId === LESSON_ID && (s.name === 'wordList' || s.name === 'groupRows'));
    expect(sites.length).toBeGreaterThanOrEqual(2 + 4);
    for (const site of sites) {
      expect(isStringArray(site.props.words) && site.props.words.length > 0, `${site.name} at line ${site.line}`).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// The example
// ---------------------------------------------------------------------------

describe('Sets, counting, and grouping: the example', () => {
  it('shows tally and group_by_length in Python, tally and groupByLength in JavaScript, Tally and GroupByLength in Go', () => {
    const code = getLesson().exampleCode;
    expect(code?.python).toContain('def tally');
    expect(code?.python).toContain('def group_by_length');
    expect(code?.javascript).toContain('function tally');
    expect(code?.javascript).toContain('function groupByLength');
    expect(code?.go).toContain('func Tally');
    expect(code?.go).toContain('func GroupByLength');
  });

  it('describes counting and grouping by length in the pseudo-code', () => {
    const step = stepOf(getLesson(), 'tally-and-group', 'example');
    expect(step.pseudo).toMatch(/count/i);
    expect(step.pseudo).toMatch(/group/i);
    expect(step.pseudo).toMatch(/length|len\b/i);
  });
});
