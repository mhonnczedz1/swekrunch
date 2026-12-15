// @vitest-environment node
// The contract for Hash Maps lesson 1, "How hashing works" (docs/content/hash-maps/hash-maps.md, "Lesson 1").
// It loads the lesson folder through the isolated loader, so it fails until lesson.yaml exists and then pins
// every ID, number, and shape the plan fixes. Wording is left to the writer.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadIsolatedLessons } from './build/isolated-lessons.ts';
import { formatIssue } from './build/issues.ts';
import { lessonTextIssues } from './lesson-text.ts';
import { checkOrder, validatePuzzle } from './puzzle-rules.ts';
import type { Puzzle } from './schema/index.ts';
import type { BuiltLesson, ContentBundle, LessonQuestion } from './types.ts';

const LESSON_DIR = resolve(import.meta.dirname, '../../content/courses/data-structures/hash-maps/how-hashing-works');
const EXAMPLE_JS = pathToFileURL(resolve(LESSON_DIR, 'examples/javascript/solution.js')).href;

type Example = { hashKey: (key: string) => number; bucketOf: (key: string, size: number) => number };
const loadExample = async (): Promise<Example> => (await import(EXAMPLE_JS)) as Example;

// ---------------------------------------------------------------------------
// The plan's tables
// ---------------------------------------------------------------------------

/** Step ID, kind, and the figure each step draws (null: no figure). From the step table and the Figures list. */
const STEPS: [id: string, kind: string, figure: string | null][] = [
  ['hook', 'hook', 'drawers'],
  ['hash-function', 'explain', 'hashSteps'],
  ['build-hash', 'build', null],
  ['to-a-bucket', 'see', 'bucketRow'],
  ['hw-check-1', 'check', 'modCheck'],
  ['good-hash', 'explain', 'spread'],
  ['hw-check-2', 'check', 'keyRow'],
  ['keys-hold-still', 'explain', 'movedKey'],
  ['bucket-of', 'example', 'trace'],
  ['lists-as-keys', 'probe', 'listVsTuple'],
  ['hash-then-mod', 'rule', 'hashThenMod'],
];

/** The Figures list for lesson 1: every figure the lesson may draw, and every one it must. */
const FIGURES = [
  'drawers',
  'hashSteps',
  'bucketRow',
  'modCheck',
  'spread',
  'keyRow',
  'movedKey',
  'trace',
  'listVsTuple',
  'hashThenMod',
];

const CONCEPTS = ['direct-lookup', 'hash-functions', 'bucket-index', 'good-hashes', 'hashable-keys'];

/** The pool table: question ID, concept, difficulty, format. Checks first, then the pool, as the loader orders them. */
const POOL: [id: string, concept: string, difficulty: 1 | 2 | 3, format: string][] = [
  ['hw-check-1', 'bucket-index', 1, 'choice'],
  ['hw-check-2', 'good-hashes', 2, 'choice'],
  ['hw-pool-1', 'direct-lookup', 1, 'choice'],
  ['hw-pool-2', 'direct-lookup', 1, 'truefalse'],
  ['hw-pool-3', 'direct-lookup', 2, 'choice'],
  ['hw-pool-4', 'direct-lookup', 2, 'truefalse'],
  ['hw-pool-5', 'direct-lookup', 1, 'choice'],
  ['hw-pool-6', 'direct-lookup', 3, 'choice'],
  ['hw-pool-7', 'hash-functions', 1, 'truefalse'],
  ['hw-pool-8', 'hash-functions', 2, 'choice'],
  ['hw-pool-9', 'hash-functions', 3, 'truefalse'],
  ['hw-pool-10', 'bucket-index', 1, 'choice'],
  ['hw-pool-11', 'bucket-index', 2, 'choice'],
  ['hw-pool-12', 'bucket-index', 3, 'choice'],
  ['hw-pool-13', 'bucket-index', 2, 'match'],
  ['hw-pool-14', 'good-hashes', 1, 'choice'],
  ['hw-pool-15', 'good-hashes', 2, 'truefalse'],
  ['hw-pool-16', 'good-hashes', 2, 'choice'],
  ['hw-pool-17', 'good-hashes', 3, 'choice'],
  ['hw-pool-18', 'hashable-keys', 1, 'match'],
  ['hw-pool-19', 'hashable-keys', 2, 'choice'],
  ['hw-pool-20', 'hashable-keys', 3, 'truefalse'],
];

/** True or false answers from the pool table's "Right answer" column. */
const TRUE_FALSE: Record<string, boolean> = {
  'hw-pool-2': false,
  'hw-pool-4': false,
  'hw-pool-7': true,
  'hw-pool-9': false,
  'hw-pool-15': true,
  'hw-pool-20': true,
};

/**
 * Multiple choice: a pattern the right option's text must match. `only` also requires that no wrong option
 * matches, for answers that are a number or a symbol (so a wrong option can't be right by accident).
 * Wording is the writer's; these are the plan's "Right answer" column, as loosely as it can be stated.
 */
const RIGHT: Record<string, { pattern: RegExp; only?: true }> = {
  'hw-check-1': { pattern: /\b1\b/, only: true },
  'hw-check-2': { pattern: /length/i },
  'hw-pool-1': { pattern: /1,?000/, only: true },
  'hw-pool-3': { pattern: /memory|space/i },
  'hw-pool-5': { pattern: /O\(1\)/ },
  'hw-pool-6': { pattern: /O\(k\)/, only: true },
  'hw-pool-8': { pattern: /3135/, only: true },
  'hw-pool-10': { pattern: /\b3\b/, only: true },
  'hw-pool-11': { pattern: /\b0\b|zero|inside|within|range/i },
  'hw-pool-12': { pattern: /-2/, only: true },
  'hw-pool-14': { pattern: /equal|same/i },
  'hw-pool-16': { pattern: /one bucket|same bucket|single bucket/i },
  'hw-pool-17': { pattern: /slow/i },
  'hw-pool-19': { pattern: /bucket|miss/i },
};

// ---------------------------------------------------------------------------
// Helpers (pure; the first describe block proves them on data that doesn't depend on lesson.yaml)
// ---------------------------------------------------------------------------

type Opt = { id: string; text: string; why: string };
type Choice = { format: 'choice'; options: Opt[]; answer: string };

const isChoice = <Q extends { format: string }>(q: Q): q is Q & Choice => q.format === 'choice';

function rightOption(q: Choice): Opt {
  const found = q.options.find((o) => o.id === q.answer);
  if (found === undefined) throw new Error(`answer "${q.answer}" is not an option`);
  return found;
}
const wrongOptions = (q: Choice): Opt[] => q.options.filter((o) => o.id !== q.answer);

/** Whether the right option is strictly the longest, as cross-check 14 counts it. */
function rightIsLongest(q: Choice): boolean {
  const right = rightOption(q).text.length;
  return wrongOptions(q).every((o) => o.text.length < right);
}

function permutations(items: readonly string[]): string[][] {
  if (items.length === 0) return [[]];
  return items.flatMap((item, i) =>
    permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]),
  );
}

/** Every order of the answer-bearing blocks that `checkOrder` accepts. */
function validOrders(puzzle: Puzzle): string[][] {
  const real = puzzle.blocks.filter((b) => b.distractor === undefined).map((b) => b.id);
  return permutations(real).filter((order) => checkOrder(puzzle, order).ok);
}

const VAGUE = /^(all|none) of the above\b/i;

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

const result = loadIsolatedLessons([LESSON_DIR]);
const errors = result.issues.filter((i) => i.severity === 'error');

/** The built lesson, or an error naming the loader's complaints (so every test fails with the real cause). */
function getLesson(): BuiltLesson {
  const lesson = result.bundle?.lessons[0];
  if (lesson === undefined) {
    throw new Error(`How hashing works did not load:\n${errors.map(formatIssue).join('\n')}`);
  }
  return lesson;
}
const getBundle = (): ContentBundle => {
  getLesson();
  return result.bundle as ContentBundle;
};

type Step = BuiltLesson['steps'][number];
function getStep<K extends Step['kind']>(id: string, kind: K): Extract<Step, { kind: K }> {
  const step = getLesson().steps.find((s) => s.id === id);
  if (step === undefined || step.kind !== kind) throw new Error(`step "${id}" of kind "${kind}" is missing`);
  return step as Extract<Step, { kind: K }>;
}
function getQuestion(id: string): LessonQuestion {
  const q = getLesson().questionPool.find((entry) => entry.id === id);
  if (q === undefined) throw new Error(`question "${id}" is missing`);
  return q;
}

/** Every string anywhere in the lesson, for whole-lesson house rules. */
function* allStrings(value: unknown): Generator<string> {
  if (typeof value === 'string') yield value;
  else if (Array.isArray(value)) for (const item of value) yield* allStrings(item);
  else if (typeof value === 'object' && value !== null) for (const item of Object.values(value)) yield* allStrings(item);
}

// ---------------------------------------------------------------------------
// Positive control: the helpers and the reference data work, whatever lesson.yaml holds
// ---------------------------------------------------------------------------

describe('How hashing works: the test helpers, on data that does not depend on lesson.yaml', () => {
  it('reads the example the lesson is pinned to (hash 97, 3105, 3135, and a long key)', async () => {
    const example = await loadExample();
    expect([example.hashKey('a'), example.hashKey('ab'), example.hashKey('ba')]).toEqual([97, 3105, 3135]);
    expect(example.hashKey('zzzzzz')).toBe(3609181632);
    expect([example.bucketOf('ab', 8), example.bucketOf('ba', 8)]).toEqual([1, 7]);
    expect(3105 % 8).toBe(1);
    expect(3135 % 8).toBe(7);
  });

  it('counts a right answer that is strictly the longest, and finds the right and wrong options', () => {
    const q: Choice = {
      format: 'choice',
      answer: 'b',
      options: [
        { id: 'a', text: 'short', why: 'x' },
        { id: 'b', text: 'a longer one', why: 'x' },
        { id: 'c', text: 'mid size', why: 'x' },
      ],
    };
    expect(rightIsLongest(q)).toBe(true);
    expect(rightIsLongest({ ...q, answer: 'c' })).toBe(false);
    expect(rightOption(q).id).toBe('b');
    expect(wrongOptions(q).map((o) => o.id)).toEqual(['a', 'c']);
    expect(VAGUE.test('All of the above')).toBe(true);
    expect(VAGUE.test('None of the above.')).toBe(true);
    expect(VAGUE.test('Allocates the above')).toBe(false);
  });

  it('finds the one valid order of a small puzzle, and sees a second one when the rules are loosened', () => {
    const puzzle: Puzzle = {
      prompt: 'Order these.',
      blocks: [
        { id: 'a', text: 'start', indent: 0 },
        { id: 'b', text: 'loop', indent: 0 },
        { id: 'c', text: 'body', indent: 1 },
        { id: 'x', text: 'wrong', indent: 0, distractor: 'No.' },
      ],
      rules: [
        { type: 'first', block: 'a', why: 'Start first.' },
        { type: 'indent', block: 'c', parent: 'b', why: 'Body in loop.' },
      ],
      answer: ['a', 'b', 'c'],
      hints: ['one', 'two'],
    };
    expect(validatePuzzle(puzzle)).toEqual([]);
    expect(validOrders(puzzle)).toEqual([['a', 'b', 'c']]);
    const loose = { ...puzzle, rules: [puzzle.rules[0] as Puzzle['rules'][number]] };
    expect(validOrders(loose).length).toBeGreaterThan(1);
    expect(checkOrder(puzzle, ['a', 'b', 'c', 'x'])).toMatchObject({ ok: false, reason: 'distractor', highlight: 'x' });
  });
});

// ---------------------------------------------------------------------------
// The lesson
// ---------------------------------------------------------------------------

describe('How hashing works: loading and shape', () => {
  it('loads with no errors, and only Test yourself warnings', () => {
    expect(errors.map(formatIssue)).toEqual([]);
    const other = result.issues.filter((i) => i.severity === 'warning' && !i.message.startsWith('Test yourself'));
    expect(other.map(formatIssue)).toEqual([]);
    expect(result.bundle).not.toBeNull();
  });

  it('is the lesson how-hashing-works, titled "How hashing works"', () => {
    const lesson = getLesson();
    expect(lesson.id).toBe('how-hashing-works');
    expect(lesson.title).toBe('How hashing works');
  });

  it('has the step IDs and kinds from the plan, in order', () => {
    expect(getLesson().steps.map((s) => [s.id, s.kind])).toEqual(STEPS.map(([id, kind]) => [id, kind]));
  });

  it('teaches exactly the five concepts, in order', () => {
    expect(getLesson().concepts.map((c) => c.id)).toEqual(CONCEPTS);
  });

  it('draws the planned figure in each step, and the build step has none', () => {
    const lesson = getLesson();
    for (const [id, , figure] of STEPS) {
      const step = lesson.steps.find((s) => s.id === id) as Step;
      const drawn = 'figure' in step ? step.figure?.name : undefined;
      expect(drawn ?? null, `step ${id}`).toBe(figure);
    }
  });

  it('draws only the ten planned figures, and all ten (every ref the build collected)', () => {
    const names = new Set(
      getBundle()
        .figureRefs.filter((r) => r.lessonId === 'how-hashing-works')
        .map((r) => r.name),
    );
    expect([...names].sort()).toEqual([...FIGURES].sort());
  });

  it('has the figure props the plan gives each figure its numbers for', () => {
    // modCheck is { hash, buckets }: the check sets up the question and never carries the bucket (the answer).
    expect(getStep('hw-check-1', 'check').figure.props).toEqual({ hash: 3105, buckets: 8 });
    const again = getStep('hw-check-1', 'check').again;
    if (again.figure !== undefined) expect(again.figure.props).toEqual({ hash: 3135, buckets: 8 });
  });
});

describe('How hashing works: questions', () => {
  it('has the 22 pool questions with the planned concept, difficulty, and format', () => {
    expect(getLesson().questionPool.map((q) => [q.id, q.concept, q.difficulty, q.format])).toEqual(POOL);
  });

  it('marks the two checks as checks and the other 20 as pool questions', () => {
    expect(getLesson().questionPool.map((q) => q.from)).toEqual([
      'check',
      'check',
      ...Array.from({ length: 20 }, () => 'pool'),
    ]);
  });

  it('has the planned counts: 5 at difficulty 3, 6 true or false, 2 matching, 14 choice', () => {
    const pool = getLesson().questionPool;
    expect(pool).toHaveLength(22);
    expect(pool.filter((q) => q.difficulty === 3)).toHaveLength(5);
    expect(pool.filter((q) => q.format === 'truefalse')).toHaveLength(6);
    expect(pool.filter((q) => q.format === 'match')).toHaveLength(2);
    expect(pool.filter((q) => q.format === 'choice')).toHaveLength(14);
  });

  it('covers every concept with at least 3 questions', () => {
    for (const id of CONCEPTS) {
      expect(getLesson().questionPool.filter((q) => q.concept === id).length, id).toBeGreaterThanOrEqual(3);
    }
  });

  it('gives every multiple-choice question four options, a to d', () => {
    for (const q of getLesson().questionPool) {
      if (isChoice(q)) expect(q.options.map((o) => o.id), q.id).toEqual(['a', 'b', 'c', 'd']);
    }
  });

  it('has the planned right answer for each multiple-choice question', () => {
    for (const [id, { pattern, only }] of Object.entries(RIGHT)) {
      const q = getQuestion(id);
      if (!isChoice(q)) throw new Error(`${id} is not multiple choice`);
      expect(rightOption(q).text, id).toMatch(pattern);
      if (only) for (const wrong of wrongOptions(q)) expect(wrong.text, `${id} wrong option ${wrong.id}`).not.toMatch(pattern);
    }
    // Every multiple-choice question is covered by the table, so no answer is left to chance.
    const choiceIds = POOL.filter(([, , , format]) => format === 'choice').map(([id]) => id);
    expect(Object.keys(RIGHT).sort()).toEqual(choiceIds.sort());
  });

  it('has the planned true or false answers (3 of 6 true)', () => {
    const tf = getLesson().questionPool.filter((q) => q.format === 'truefalse');
    expect(Object.fromEntries(tf.map((q) => [q.id, q.format === 'truefalse' ? q.answer : null]))).toEqual(TRUE_FALSE);
    expect(Object.values(TRUE_FALSE).filter(Boolean)).toHaveLength(3);
  });

  it('has hw-pool-13 matching hashes 9, 16, 23, 12 to buckets 1, 0, 7, 4 (8 buckets)', () => {
    const q = getQuestion('hw-pool-13');
    if (q.format !== 'match') throw new Error('hw-pool-13 is not a match question');
    expect(q.pairs).toHaveLength(4);
    const number = (text: string): number => Number(/\d+/.exec(text)?.[0]);
    const lefts = q.pairs.map((p) => number(p.left));
    expect([...lefts].sort((x, y) => x - y)).toEqual([9, 12, 16, 23]);
    for (const pair of q.pairs) expect(number(pair.right), pair.left).toBe(number(pair.left) % 8);
    expect(new Set(q.pairs.map((p) => number(p.right)))).toEqual(new Set([1, 0, 7, 4]));
  });

  it('has hw-pool-18 matching Python, Go, and JavaScript to their list-key outcomes', () => {
    const q = getQuestion('hw-pool-18');
    if (q.format !== 'match') throw new Error('hw-pool-18 is not a match question');
    expect(q.pairs).toHaveLength(3);
    const rightOf = (language: RegExp): string => {
      const pair = q.pairs.find((p) => language.test(p.left));
      if (pair === undefined) throw new Error(`no pair for ${language}`);
      return pair.right;
    };
    expect(rightOf(/python/i)).toMatch(/TypeError/);
    expect(rightOf(/\bgo\b/i)).toMatch(/compil/i);
    expect(rightOf(/javascript/i)).toMatch(/identity/i);
  });

  it('has both checks with an again variant, two hints, and the planned right answers', () => {
    for (const id of ['hw-check-1', 'hw-check-2']) {
      const check = getStep(id, 'check');
      expect(check.again.question.length, id).toBeGreaterThan(0);
      expect(check.hints, id).toHaveLength(2);
      expect(check.hints.every((h) => h.trim().length > 0), id).toBe(true);
      expect(check.format, id).toBe('choice');
      expect(check.again.format, id).toBe('choice');
    }
    // hw-check-1: hash 3105 -> bucket 1; again: hash 3135 -> bucket 7.
    const again = getStep('hw-check-1', 'check').again;
    if (!isChoice(again)) throw new Error('hw-check-1 again is not multiple choice');
    expect(rightOption(again).text).toMatch(/\b7\b/);
    for (const wrong of wrongOptions(again)) expect(wrong.text).not.toMatch(/\b7\b/);
    expect(again.options).toHaveLength(4);
  });

  it('has at least 3 common questions, each with an answer', () => {
    const questions = getLesson().questions;
    expect(questions.length).toBeGreaterThanOrEqual(3);
    for (const { q, a } of questions) {
      expect(q.trim().length).toBeGreaterThan(0);
      expect(a.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('How hashing works: no giveaways', () => {
  it('has the right option strictly longest in at most 4 of the 14 multiple-choice questions', () => {
    const choices = getLesson().questionPool.filter(isChoice);
    expect(choices).toHaveLength(14);
    expect(choices.filter(rightIsLongest).length).toBeLessThanOrEqual(4);
  });

  it('never has a right option that is much longer than the rest (25% over the longest wrong one)', () => {
    for (const q of getLesson().questionPool.filter(isChoice)) {
      const longestWrong = Math.max(...wrongOptions(q).map((o) => o.text.length));
      expect(rightOption(q).text.length, q.id).toBeLessThanOrEqual(longestWrong * 1.25);
    }
  });

  it('spreads right answers over the letters, with no letter on more than half the questions', () => {
    const answers = getLesson().questionPool.filter(isChoice).map((q) => q.answer);
    expect(new Set(answers).size).toBeGreaterThanOrEqual(3);
    for (const letter of new Set(answers)) {
      expect(answers.filter((a) => a === letter).length, letter).toBeLessThanOrEqual(7);
    }
  });

  it('has no "all of the above" or "none of the above", in the pool or in the again variants', () => {
    const lesson = getLesson();
    const again = lesson.steps.flatMap((s) => (s.kind === 'check' ? [s.again] : []));
    for (const q of [...lesson.questionPool, ...again]) {
      if (isChoice(q)) for (const o of q.options) expect(o.text, `${o.id}: ${o.text}`).not.toMatch(VAGUE);
    }
  });

  it('gives every option, true or false answer, and matching question a non-empty why', () => {
    const lesson = getLesson();
    const again = lesson.steps.flatMap((s) => (s.kind === 'check' ? [s.again] : []));
    for (const q of [...lesson.questionPool, ...again]) {
      if (isChoice(q)) for (const o of q.options) expect(o.why.trim().length, `${o.id}`).toBeGreaterThan(0);
      else expect((q as { why: string }).why.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('How hashing works: house style', () => {
  it('has no step-count or time lines, no em or en dashes, and a word count inside the budget', () => {
    expect(lessonTextIssues(getLesson())).toEqual([]);
  });

  it('uses straight quotes and plain spaces only', () => {
    for (const text of allStrings(getLesson())) {
      expect(text).not.toMatch(/[‘’“” ]/);
    }
  });

  it('never uses the keys cat, dog, owl, or elk, which lesson 2 gives other hashes', () => {
    for (const text of allStrings(getLesson())) expect(text).not.toMatch(/\b(cat|dog|owl|elk)\b/i);
  });

  it('does not restate lesson 2 thresholds (0.75, two-thirds)', () => {
    for (const text of allStrings(getLesson())) {
      expect(text).not.toMatch(/0\.75|two[- ]thirds|\b2\/3\b/i);
    }
  });

  it('lists at least 3 public https sources, including Python, Go, and MDN or the spec', () => {
    const { sources } = getLesson();
    expect(sources.length).toBeGreaterThanOrEqual(3);
    const hosts = sources.map((s) => new URL(s.url).hostname);
    expect(hosts).toContain('docs.python.org');
    expect(hosts).toContain('go.dev');
    expect(hosts.some((h) => h === 'developer.mozilla.org' || h === 'tc39.es')).toBe(true);
    for (const { url } of sources) expect(url.startsWith('https://'), url).toBe(true);
  });
});

describe('How hashing works: the other steps', () => {
  it('asks the list-versus-tuple probe', () => {
    const probe = getStep('lists-as-keys', 'probe');
    expect(probe.question).toMatch(/list/i);
    expect(probe.question).toMatch(/tuple/i);
    expect(probe.points.length).toBeGreaterThanOrEqual(1);
  });

  it('has a rule step that is the recap (not a spot rule), with text', () => {
    const rule = getStep('hash-then-mod', 'rule');
    expect(rule.text.trim().length).toBeGreaterThan(0);
    expect(rule.spot).toBe(false);
  });
});

describe('How hashing works: the build-hash puzzle', () => {
  const puzzle = (): Puzzle => getStep('build-hash', 'build').puzzle;
  const distractorIds = (): string[] =>
    puzzle()
      .blocks.filter((b) => b.distractor !== undefined)
      .map((b) => b.id);

  it('is valid, with the answer a, b, c, d', () => {
    expect(validatePuzzle(puzzle())).toEqual([]);
    expect(puzzle().answer).toEqual(['a', 'b', 'c', 'd']);
    expect(checkOrder(puzzle(), puzzle().answer)).toEqual({ ok: true });
  });

  it('has blocks a to d (c indented one level in b, the rest flat) and exactly two distractors', () => {
    const real = puzzle().blocks.filter((b) => b.distractor === undefined);
    expect(real.map((b) => [b.id, b.indent])).toEqual([
      ['a', 0],
      ['b', 0],
      ['c', 1],
      ['d', 0],
    ]);
    expect(puzzle().blocks).toHaveLength(6);
    expect(distractorIds()).toHaveLength(2);
    for (const block of puzzle().blocks) if (block.distractor !== undefined) expect(block.distractor.trim().length).toBeGreaterThan(0);
  });

  it('has the three rules: first a, indent c in b, last d', () => {
    const rules = puzzle().rules;
    expect(rules).toHaveLength(3);
    expect(rules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'first', block: 'a' }),
        expect.objectContaining({ type: 'indent', block: 'c', parent: 'b' }),
        expect.objectContaining({ type: 'last', block: 'd' }),
      ]),
    );
  });

  it('has exactly one valid order of its real blocks (every permutation tried)', () => {
    expect(validOrders(puzzle())).toEqual([['a', 'b', 'c', 'd']]);
  });

  it('rejects a, d, b, c on the last rule, with d highlighted', () => {
    expect(checkOrder(puzzle(), ['a', 'd', 'b', 'c'])).toMatchObject({ ok: false, reason: 'rule', highlight: 'd' });
  });

  it('rejects a missing block', () => {
    expect(checkOrder(puzzle(), ['a', 'b', 'c'])).toMatchObject({ ok: false, reason: 'missing' });
  });

  it('rejects each distractor, wherever it is placed, with that distractor highlighted', () => {
    expect(distractorIds()).toHaveLength(2);
    for (const id of distractorIds()) {
      for (let at = 0; at <= 4; at++) {
        const placed = [...puzzle().answer.slice(0, at), id, ...puzzle().answer.slice(at)];
        expect(checkOrder(puzzle(), placed), `${id} at ${at}`).toMatchObject({ ok: false, reason: 'distractor', highlight: id });
      }
    }
  });
});

describe('How hashing works: the example', () => {
  it('shows hash_key and bucket_of in Python, HashKey and BucketOf in Go, hashKey and bucketOf in JavaScript', () => {
    const code = getLesson().exampleCode;
    expect(code).not.toBeNull();
    expect(code?.python).toContain('def hash_key');
    expect(code?.python).toContain('def bucket_of');
    expect(code?.javascript).toContain('function hashKey');
    expect(code?.javascript).toContain('function bucketOf');
    expect(code?.go).toContain('func HashKey');
    expect(code?.go).toContain('func BucketOf');
  });

  it('has a bucket-of step whose pseudo-code shows both functions and uses mod', () => {
    const { pseudo } = getStep('bucket-of', 'example');
    expect(pseudo).toContain('mod');
    expect(pseudo).toContain('hashKey');
    expect(pseudo).toContain('bucketOf');
  });

  it('puts each to-a-bucket frame key in the bucket the JavaScript example picks (8 buckets, one key more per frame)', async () => {
    const example = await loadExample();
    const step = getStep('to-a-bucket', 'see');
    const base = (step.figure.props ?? {}) as { size?: number };
    expect(step.frames).toHaveLength(4);
    let previous: [string, number, number][] = [];
    step.frames.forEach((frame, i) => {
      const props = frame.props as { size?: number; placed: [string, number, number][] };
      const size = props.size ?? base.size ?? 8;
      expect(size, `frame ${i} size`).toBe(8);
      expect(props.placed, `frame ${i}`).toHaveLength(i + 1);
      expect(props.placed.slice(0, previous.length), `frame ${i} keeps the earlier keys`).toEqual(previous);
      for (const [key, hash, bucket] of props.placed) {
        expect(typeof key, `frame ${i} key`).toBe('string');
        expect(key, `frame ${i} key is ASCII`).toMatch(/^[\x21-\x7e]+$/);
        expect(hash, `${key} hash`).toBe(example.hashKey(key));
        expect(bucket, `${key} bucket`).toBe(example.bucketOf(key, size));
        expect(bucket, `${key} bucket range`).toBeGreaterThanOrEqual(0);
        expect(bucket, `${key} bucket range`).toBeLessThan(size);
      }
      previous = props.placed;
    });
    expect(new Set(previous.map(([key]) => key)).size, 'four different keys').toBe(4);
  });

  it('keeps hw-check-1 in step with the example: hash 3105 is "ab", and "ab" is bucket 1 of 8', async () => {
    const example = await loadExample();
    expect(example.hashKey('ab')).toBe(getStep('hw-check-1', 'check').figure.props?.hash);
    expect(example.bucketOf('ab', 8)).toBe(1);
    const again = getStep('hw-check-1', 'check').again;
    if (again.figure !== undefined) expect(example.hashKey('ba')).toBe(again.figure.props?.hash);
  });
});
