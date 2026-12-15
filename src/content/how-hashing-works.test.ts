// @vitest-environment node
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadIsolatedLessons } from './build/isolated-lessons.ts';
import { formatIssue } from './build/issues.ts';
import { lessonTextIssues } from './lesson-text.ts';
import { checkOrder, validatePuzzle } from './puzzle-rules.ts';
import type { BuiltLesson } from './types.ts';

const LESSON_DIR = resolve(import.meta.dirname, '../../content/courses/data-structures/hash-maps/how-hashing-works');

const { bundle, issues } = loadIsolatedLessons([LESSON_DIR]);
if (bundle === null) {
  throw new Error(`How hashing works did not load:\n${issues.filter((i) => i.severity === 'error').map(formatIssue).join('\n')}`);
}
const lesson = bundle.lessons[0] as BuiltLesson;

const STEPS: [string, string][] = [
  ['hook', 'hook'],
  ['hash-function', 'explain'],
  ['build-hash', 'build'],
  ['to-a-bucket', 'see'],
  ['hw-check-1', 'check'],
  ['good-hash', 'explain'],
  ['hw-check-2', 'check'],
  ['keys-hold-still', 'explain'],
  ['bucket-of', 'example'],
  ['lists-as-keys', 'probe'],
  ['hash-then-mod', 'rule'],
];

const CONCEPTS = ['direct-lookup', 'hash-functions', 'bucket-index', 'good-hashes', 'hashable-keys'];

// id, concept, difficulty, format
const POOL: [string, string, 1 | 2 | 3, string][] = [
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

describe('How hashing works: loading', () => {
  it('loads with no errors, and only Test yourself warnings', () => {
    expect(issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(issues.filter((i) => i.severity === 'warning' && !i.message.startsWith('Test yourself'))).toEqual([]);
  });

  it('has the step IDs and kinds from the plan', () => {
    expect(lesson.steps.map((s) => [s.id, s.kind])).toEqual(STEPS);
  });

  it('teaches the five concepts', () => {
    expect(lesson.concepts.map((c) => c.id)).toEqual(CONCEPTS);
  });
});

describe('How hashing works: questions', () => {
  it('has the 22 pool questions with the planned concept, difficulty, and format', () => {
    expect(lesson.questionPool.map((q) => [q.id, q.concept, q.difficulty, q.format])).toEqual(POOL);
  });

  it('covers every concept with at least 3 questions and has at least 3 at difficulty 3', () => {
    for (const id of CONCEPTS) {
      expect(lesson.questionPool.filter((q) => q.concept === id).length, id).toBeGreaterThanOrEqual(3);
    }
    expect(lesson.questionPool.filter((q) => q.difficulty === 3).length).toBeGreaterThanOrEqual(3);
  });

  it('gives nothing away by length', () => {
    expect(issues.filter((i) => /gives it away|longest option/.test(i.message))).toEqual([]);
  });

  it('has at least 3 common questions', () => {
    expect(lesson.questions.length).toBeGreaterThanOrEqual(3);
  });

  it('gives both checks an again variant and two hints', () => {
    for (const id of ['hw-check-1', 'hw-check-2']) {
      const check = lesson.steps.find((s) => s.id === id);
      expect(check?.kind).toBe('check');
      if (check?.kind !== 'check') continue;
      expect(check.again.question.length).toBeGreaterThan(0);
      expect(check.hints).toHaveLength(2);
    }
  });
});

describe('How hashing works: text and sources', () => {
  it('has no step-count or time lines, no long dashes, and a word count inside the budget', () => {
    expect(lessonTextIssues(lesson)).toEqual([]);
  });

  it('lists at least 3 public sources, including Python, Go, and MDN or the spec', () => {
    expect(lesson.sources.length).toBeGreaterThanOrEqual(3);
    const hosts = lesson.sources.map((s) => new URL(s.url).host);
    expect(hosts).toContain('docs.python.org');
    expect(hosts).toContain('go.dev');
    expect(hosts.some((h) => h === 'developer.mozilla.org' || h === 'tc39.es')).toBe(true);
  });
});

describe('How hashing works: the build-hash puzzle', () => {
  const step = lesson.steps.find((s) => s.id === 'build-hash');
  if (step?.kind !== 'build') throw new Error('build-hash is not a build step');
  const { puzzle } = step;
  const distractors = puzzle.blocks.filter((b) => b.distractor !== undefined).map((b) => b.id);

  it('is valid and its answer is a, b, c, d', () => {
    expect(validatePuzzle(puzzle)).toEqual([]);
    expect(puzzle.answer).toEqual(['a', 'b', 'c', 'd']);
    expect(checkOrder(puzzle, puzzle.answer)).toEqual({ ok: true });
  });

  it('has exactly one valid order of the real blocks', () => {
    const real = puzzle.blocks.filter((b) => b.distractor === undefined).map((b) => b.id);
    const orders = (rest: string[]): string[][] =>
      rest.length === 0 ? [[]] : rest.flatMap((id) => orders(rest.filter((r) => r !== id)).map((o) => [id, ...o]));
    const valid = orders(real).filter((o) => checkOrder(puzzle, o).ok);
    expect(valid).toEqual([puzzle.answer]);
  });

  it('rejects a, d, b, c with d highlighted', () => {
    const result = checkOrder(puzzle, ['a', 'd', 'b', 'c']);
    expect(result).toMatchObject({ ok: false, reason: 'rule', highlight: 'd' });
  });

  it('rejects each of its two distractors', () => {
    expect(distractors).toHaveLength(2);
    for (const id of distractors) {
      const result = checkOrder(puzzle, [...puzzle.answer, id]);
      expect(result, id).toMatchObject({ ok: false, reason: 'distractor', highlight: id });
    }
  });
});

describe('How hashing works: the example', () => {
  it('shows bucket_of in Python and mod in the pseudo-code', () => {
    expect(lesson.exampleCode?.python).toContain('def bucket_of');
    const step = lesson.steps.find((s) => s.id === 'bucket-of');
    expect(step?.kind === 'example' && step.pseudo).toContain('mod');
  });

  it('puts each to-a-bucket frame key in the bucket the JavaScript example picks', async () => {
    const mod: { hashKey: (key: string) => number; bucketOf: (key: string, size: number) => number } = await import(
      pathToFileURL(resolve(LESSON_DIR, 'examples/javascript/solution.js')).href
    );
    const step = lesson.steps.find((s) => s.id === 'to-a-bucket');
    if (step?.kind !== 'see') throw new Error('to-a-bucket is not a see step');
    expect(step.frames).toHaveLength(4);
    const base = (step.figure.props ?? {}) as { size?: number };
    step.frames.forEach((frame, i) => {
      const props = frame.props as { size?: number; placed: [string, number, number][] };
      const size = props.size ?? base.size ?? 8;
      expect(props.placed, `frame ${i}`).toHaveLength(i + 1);
      for (const [key, hash, bucket] of props.placed) {
        expect(hash, `${key} hash`).toBe(mod.hashKey(key));
        expect(bucket, `${key} bucket`).toBe(mod.bucketOf(key, size));
      }
    });
  });

  it('keeps the numbers in the checks in step with the example', async () => {
    const mod: { hashKey: (key: string) => number } = await import(
      pathToFileURL(resolve(LESSON_DIR, 'examples/javascript/solution.js')).href
    );
    expect([mod.hashKey('a'), mod.hashKey('ab'), mod.hashKey('ba')]).toEqual([97, 3105, 3135]);
    const check = lesson.steps.find((s) => s.id === 'hw-check-1');
    expect(check?.kind === 'check' && check.figure.props).toMatchObject({ hash: 3105, buckets: 8 });
  });
});
