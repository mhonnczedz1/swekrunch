// @vitest-environment node
// The contract for the reference lesson, "Collisions and load factor" (content-format Task 9, Step 1).
// It loads the lesson folder through the isolated loader (Task 8 swaps in loadContent later) and pins every ID,
// number, and shape the plan fixes. Figures are checked by the figure test, not here.
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadIsolatedLessons } from './build/isolated-lessons.ts';
import { formatIssue } from './build/issues.ts';
import { lessonTextIssues } from './lesson-text.ts';
import { parseMarkdown } from './markdown.ts';
import { checkOrder, validatePuzzle } from './puzzle-rules.ts';
import type { Puzzle } from './schema/index.ts';
import type { BuiltLesson, ContentBundle, LessonQuestion } from './types.ts';

const LESSON_DIR = resolve(
  import.meta.dirname,
  '../../content/courses/data-structures/hash-maps/collisions-and-load-factor',
);

/** Step ID and kind, from the step table. */
const STEPS: [id: string, kind: string][] = [
  ['hook', 'hook'],
  ['why-collisions', 'explain'],
  ['two-ways', 'explain'],
  ['fill-up', 'see'],
  ['lf-check-1', 'check'],
  ['put-order', 'build'],
  ['lookup', 'example'],
  ['all-one-bucket', 'probe'],
  ['resize-at-three-quarters', 'rule'],
];

/** The mockup's SEE notes, in order. */
const SEE_NOTES = [
  'An empty table with 5 buckets. Load factor: 0 / 5 = 0.',
  '"cat" hashes to 7. 7 mod 5 = 2, so it goes in bucket 2. Load factor: 1 / 5 = 0.2.',
  '"dog" hashes to 12. 12 mod 5 = 2. Collision: bucket 2 now holds a chain of two.',
  '"owl" hashes to 3. Bucket 3 is empty, so no collision. Load factor: 3 / 5 = 0.6.',
  '"elk" hashes to 22. 22 mod 5 = 2 again. Finding "elk" now means walking a chain of three.',
  'Load factor 4 / 5 = 0.8 is past 0.75, so the table doubles to 10 buckets and everything is re-placed. The longest chain drops from 3 to 2.',
];

/** The mockup's SOLUTION. */
const SOLUTION = ['a', 'b', 'c', 'd', 'e', 'g', 'f'];

const CONCEPTS = ['why-collisions', 'chaining', 'open-addressing', 'load-factor', 'resizing', 'worst-case'];

/** The pool table: question ID, concept, difficulty, format. The check first, then the pool, as the loader orders them. */
const POOL: [id: string, concept: string, difficulty: 1 | 2 | 3, format: string][] = [
  ['lf-check-1', 'load-factor', 1, 'choice'],
  ['lf-pool-1', 'load-factor', 1, 'choice'],
  ['lf-pool-2', 'load-factor', 2, 'choice'],
  ['lf-pool-3', 'why-collisions', 1, 'choice'],
  ['lf-pool-4', 'why-collisions', 1, 'choice'],
  ['lf-pool-5', 'chaining', 1, 'truefalse'],
  ['lf-pool-6', 'chaining', 2, 'choice'],
  ['lf-pool-7', 'open-addressing', 1, 'choice'],
  ['lf-pool-8', 'open-addressing', 2, 'choice'],
  ['lf-pool-9', 'open-addressing', 3, 'choice'],
  ['lf-pool-10', 'resizing', 1, 'truefalse'],
  ['lf-pool-11', 'resizing', 2, 'choice'],
  ['lf-pool-12', 'resizing', 3, 'choice'],
  ['lf-pool-13', 'resizing', 3, 'choice'],
  ['lf-pool-14', 'worst-case', 2, 'match'],
  ['lf-pool-15', 'worst-case', 3, 'choice'],
  ['lf-pool-16', 'worst-case', 2, 'choice'],
];

/**
 * Multiple choice: a pattern the right option's text must match. `only` also requires that no wrong option
 * matches, for answers that are a number or a name (so a wrong option can't be right by accident).
 */
const RIGHT: Record<string, { pattern: RegExp; only?: true }> = {
  'lf-pool-1': { pattern: /0\.5/, only: true },
  'lf-pool-2': { pattern: /\b8th\b/, only: true },
  'lf-pool-3': { pattern: /more possible keys|far more/i },
  'lf-pool-4': { pattern: /at least 2|two or more|more than one/i },
  'lf-pool-6': { pattern: /\b3\b/, only: true },
  'lf-pool-7': { pattern: /bucket 5/i, only: true },
  'lf-pool-8': { pattern: /bucket 0/i, only: true },
  'lf-pool-9': { pattern: /chaining/i, only: true },
  'lf-pool-11': { pattern: /\bcat\b/i, only: true },
  'lf-pool-12': { pattern: /O\(n\)/, only: true },
  'lf-pool-13': { pattern: /\b32\b/, only: true },
  'lf-pool-15': { pattern: /O\(log n\)/, only: true },
  'lf-pool-16': { pattern: /on purpose|chosen|deliberate/i },
};

// ---------------------------------------------------------------------------
// Helpers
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

function getLesson(): BuiltLesson {
  const lesson = result.bundle?.lessons[0];
  if (lesson === undefined) {
    throw new Error(`Collisions and load factor did not load:\n${errors.map(formatIssue).join('\n')}`);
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

function* allStrings(value: unknown): Generator<string> {
  if (typeof value === 'string') yield value;
  else if (Array.isArray(value)) for (const item of value) yield* allStrings(item);
  else if (typeof value === 'object' && value !== null) for (const item of Object.values(value)) yield* allStrings(item);
}

// ---------------------------------------------------------------------------
// The lesson
// ---------------------------------------------------------------------------

describe('Collisions and load factor: loading and shape', () => {
  it('loads with no errors, and only Test yourself warnings', () => {
    expect(errors.map(formatIssue)).toEqual([]);
    const other = result.issues.filter((i) => i.severity === 'warning' && !i.message.startsWith('Test yourself'));
    expect(other.map(formatIssue)).toEqual([]);
    expect(result.bundle).not.toBeNull();
  });

  it('is the lesson collisions-and-load-factor, titled "Collisions and load factor"', () => {
    const lesson = getLesson();
    expect(lesson.id).toBe('collisions-and-load-factor');
    expect(lesson.title).toBe('Collisions and load factor');
  });

  it('has the step kinds in order, with the IDs from the table', () => {
    expect(getLesson().steps.map((s) => [s.id, s.kind])).toEqual(STEPS);
  });

  it('teaches the six concepts, in order', () => {
    expect(getLesson().concepts.map((c) => c.id)).toEqual(CONCEPTS);
  });

  it('has 6 frames in fill-up whose notes equal the mockup, and the last frame is 10 buckets', () => {
    const step = getStep('fill-up', 'see');
    expect(step.frames).toHaveLength(6);
    expect(step.frames.map((f) => f.note)).toEqual(SEE_NOTES);
    expect((step.frames[5]?.props as { size?: number }).size).toBe(10);
  });

  it('keeps every frame in step with the mockup: items, the hot bucket, and the table size', () => {
    const frames = getStep('fill-up', 'see').frames.map((f) => f.props as { items: [string, number][]; hot?: number; size?: number });
    expect(frames.map((f) => f.items)).toEqual([
      [],
      [['cat', 2]],
      [['cat', 2], ['dog', 2]],
      [['cat', 2], ['dog', 2], ['owl', 3]],
      [['cat', 2], ['dog', 2], ['owl', 3], ['elk', 2]],
      [['cat', 7], ['dog', 2], ['owl', 3], ['elk', 2]],
    ]);
    expect(frames.map((f) => f.hot)).toEqual([undefined, undefined, 2, undefined, 2, undefined]);
    expect(frames.map((f) => f.size ?? 5)).toEqual([5, 5, 5, 5, 5, 10]);
  });

  it('lays two cards and the load factor part into two-ways, with the chain and open figures', () => {
    const step = getStep('two-ways', 'explain');
    expect(step.figure.name).toBe('loadGauge');
    expect(Object.keys(step.figures ?? {}).sort()).toEqual(['chain', 'open']);
    expect(parseMarkdown(step.body).blocks.filter((b) => b.t === 'card')).toHaveLength(2);
  });

  it('shows the check figure with 8 buckets and 7 items, and never the answer', () => {
    expect(getStep('lf-check-1', 'check').figure.props).toEqual({ buckets: 8, items: 7 });
  });
});

describe('Collisions and load factor: questions', () => {
  it('has the 17 questions with the planned concept, difficulty, and format', () => {
    expect(getLesson().questionPool.map((q) => [q.id, q.concept, q.difficulty, q.format])).toEqual(POOL);
  });

  it('marks the check as a check and the other 16 as pool questions', () => {
    expect(getLesson().questionPool.map((q) => q.from)).toEqual(['check', ...Array.from({ length: 16 }, () => 'pool')]);
  });

  it('has at least 4 questions at difficulty 3, and every concept covered', () => {
    const pool = getLesson().questionPool;
    expect(pool).toHaveLength(17);
    expect(pool.filter((q) => q.difficulty === 3).length).toBeGreaterThanOrEqual(4);
    for (const id of CONCEPTS) expect(pool.some((q) => q.concept === id), id).toBe(true);
  });

  it('has lf-pool-5 and lf-pool-10 as true or false, lf-pool-14 as matching, and the rest multiple choice', () => {
    const pool = getLesson().questionPool;
    const formats = (format: string) => pool.filter((q) => q.format === format).map((q) => q.id);
    expect(formats('truefalse')).toEqual(['lf-pool-5', 'lf-pool-10']);
    expect(formats('match')).toEqual(['lf-pool-14']);
    expect(formats('choice')).toHaveLength(14);
  });

  it('has lf-pool-5 true and lf-pool-10 false', () => {
    const q5 = getQuestion('lf-pool-5');
    const q10 = getQuestion('lf-pool-10');
    if (q5.format !== 'truefalse' || q10.format !== 'truefalse') throw new Error('not true or false');
    expect(q5.answer).toBe(true);
    expect(q10.answer).toBe(false);
  });

  it('matches chaining, open addressing, resizing, and a random hash seed in lf-pool-14', () => {
    const q = getQuestion('lf-pool-14');
    if (q.format !== 'match') throw new Error('lf-pool-14 is not a match question');
    expect(q.pairs).toHaveLength(4);
    const rightOf = (name: RegExp): string => {
      const pair = q.pairs.find((p) => name.test(p.left));
      if (pair === undefined) throw new Error(`no pair for ${name}`);
      return pair.right;
    };
    expect(rightOf(/chaining/i)).toMatch(/list/i);
    expect(rightOf(/open addressing/i)).toMatch(/free|next|empty/i);
    expect(rightOf(/resiz/i)).toMatch(/re-?placed|more buckets/i);
    expect(rightOf(/seed/i)).toMatch(/collide|on purpose/i);
  });

  it('gives every multiple-choice question four options, a to d, apart from the again variant', () => {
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
  });

  it('has lf-check-1 and its again variant both answered a, and again with 3 options', () => {
    const check = getStep('lf-check-1', 'check');
    expect(check.format).toBe('choice');
    expect(check.again.format).toBe('choice');
    if (!isChoice(check) || !isChoice(check.again)) throw new Error('lf-check-1 is not multiple choice');
    expect(check.answer).toBe('a');
    expect(check.again.answer).toBe('a');
    expect(check.again.options).toHaveLength(3);
    expect(check.hints).toHaveLength(2);
    expect(check.hints.every((h) => h.trim().length > 0)).toBe(true);
    expect(rightOption(check).text).toMatch(/0\.875.*yes/i);
    expect(rightOption(check.again).text).toMatch(/0\.8125.*yes/i);
  });

  it('has 4 common questions, each with an answer', () => {
    const questions = getLesson().questions;
    expect(questions).toHaveLength(4);
    for (const { q, a } of questions) {
      expect(q.trim().length).toBeGreaterThan(0);
      expect(a.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('Collisions and load factor: no giveaways', () => {
  it('has the right option strictly longest in at most a third of the 14 multiple-choice questions', () => {
    const choices = getLesson().questionPool.filter(isChoice);
    expect(choices).toHaveLength(14);
    expect(choices.filter(rightIsLongest).length).toBeLessThanOrEqual(Math.floor(choices.length / 3));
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

  it('has no "all of the above" or "none of the above", in the pool or in the again variant', () => {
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

describe('Collisions and load factor: house style', () => {
  it('has no step-count or time lines, no em or en dashes, and a word count inside the budget', () => {
    expect(lessonTextIssues(getLesson())).toEqual([]);
  });

  it('uses straight quotes and plain spaces only', () => {
    for (const text of allStrings(getLesson())) {
      expect(text).not.toMatch(/[\u2018\u2019\u201c\u201d\u00a0]/);
    }
  });

  it('never reuses the ids or keys of lessons 1 and 3 (hw-, scg-)', () => {
    for (const q of getLesson().questionPool) expect(q.id).toMatch(/^lf-/);
  });

  it('lists public https sources, including the Java HashMap docs and CPython source', () => {
    const { sources } = getLesson();
    expect(sources.length).toBeGreaterThanOrEqual(3);
    const hosts = sources.map((s) => new URL(s.url).hostname);
    expect(hosts).toContain('docs.oracle.com');
    expect(hosts).toContain('github.com');
    for (const { url } of sources) expect(url.startsWith('https://'), url).toBe(true);
  });

  it('draws the 9 planned figures in this lesson, in the planned steps', () => {
    const names = new Set(
      getBundle()
        .figureRefs.filter((r) => r.lessonId === 'collisions-and-load-factor')
        .map((r) => r.name),
    );
    expect([...names].sort()).toEqual(
      ['allInOne', 'bucketScene', 'chain', 'chainVsTree', 'coats', 'keys', 'loadGauge', 'open', 'resize', 'tableCheck', 'trace'].sort(),
    );
  });
});

describe('Collisions and load factor: the build puzzle', () => {
  const puzzle = (): Puzzle => getStep('put-order', 'build').puzzle;

  it('is valid, and its answer is the mockup SOLUTION', () => {
    expect(validatePuzzle(puzzle())).toEqual([]);
    expect(puzzle().answer).toEqual(SOLUTION);
    expect(checkOrder(puzzle(), puzzle().answer)).toEqual({ ok: true });
  });

  it('has the bank in the order e, x, c, g, a, f, d, b, with x the only distractor', () => {
    expect(puzzle().blocks.map((b) => b.id)).toEqual(['e', 'x', 'c', 'g', 'a', 'f', 'd', 'b']);
    expect(puzzle().blocks.filter((b) => b.distractor !== undefined).map((b) => b.id)).toEqual(['x']);
    expect(puzzle().hints).toHaveLength(2);
  });

  it('accepts both orders of e and g, and rejects e after f with f highlighted', () => {
    expect(checkOrder(puzzle(), ['a', 'b', 'c', 'd', 'g', 'e', 'f'])).toEqual({ ok: true });
    expect(checkOrder(puzzle(), ['a', 'b', 'c', 'd', 'g', 'f', 'e'])).toMatchObject({
      ok: false,
      reason: 'rule',
      highlight: 'f',
    });
  });

  it('rejects any order holding x, with x highlighted', () => {
    for (let at = 0; at <= SOLUTION.length; at++) {
      const placed = [...SOLUTION.slice(0, at), 'x', ...SOLUTION.slice(at)];
      expect(checkOrder(puzzle(), placed), `x at ${at}`).toMatchObject({ ok: false, reason: 'distractor', highlight: 'x' });
    }
  });

  it('has the mockup six rules plus before e f, and without the seventh the reversed pair slips through', () => {
    const rules = puzzle().rules;
    expect(rules).toHaveLength(7);
    expect(rules[rules.length - 1]).toMatchObject({ type: 'before', a: 'e', b: 'f' });
    expect(rules[rules.length - 1]?.why).toBe(
      'Append before resizing. A resize replaces the buckets, so the bucket you picked earlier is gone.',
    );
    const original: Puzzle = { ...puzzle(), rules: rules.slice(0, 6) };
    expect(checkOrder(original, ['a', 'b', 'c', 'd', 'g', 'f', 'e'])).toEqual({ ok: true });
  });

  it('has exactly two valid orders of the real blocks (e and g swap), every permutation tried', () => {
    expect(validOrders(puzzle()).sort()).toEqual([
      ['a', 'b', 'c', 'd', 'e', 'g', 'f'],
      ['a', 'b', 'c', 'd', 'g', 'e', 'f'],
    ]);
  });

  it('rejects a missing block', () => {
    expect(checkOrder(puzzle(), ['a', 'b', 'c', 'd', 'e', 'g'])).toMatchObject({ ok: false, reason: 'missing' });
  });
});

describe('Collisions and load factor: the example, probe, and rule', () => {
  it('shows get, put, and Table in the three example tabs', () => {
    const code = getLesson().exampleCode;
    expect(code).not.toBeNull();
    expect(code?.python).toContain('def get');
    expect(code?.javascript).toContain('function get');
    expect(code?.go).toContain('func (t *Table) Get');
  });

  it('has a lookup step whose pseudo-code shows get and uses mod', () => {
    const { pseudo, figure } = getStep('lookup', 'example');
    expect(pseudo).toContain('function get(table, key)');
    expect(pseudo).toContain('mod');
    expect(figure.name).toBe('trace');
  });

  it('has a probe with the chain-versus-tree answer figure and two points', () => {
    const probe = getStep('all-one-bucket', 'probe');
    expect(probe.figure.name).toBe('allInOne');
    expect(probe.answerFigure?.name).toBe('chainVsTree');
    expect(probe.points).toHaveLength(2);
  });

  it('has a rule step that is the recap, with the resize figure', () => {
    const rule = getStep('resize-at-three-quarters', 'rule');
    expect(rule.spot).toBe(false);
    expect(rule.text.trim().length).toBeGreaterThan(0);
    expect(rule.figure?.name).toBe('resize');
  });

  it('gives bucketScene the planned alt text', () => {
    expect(getStep('fill-up', 'see').figure.alt).toBe('Hash table buckets with stacked items');
  });
});
