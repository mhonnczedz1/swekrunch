// Test helper: writes a small valid content tree to a fresh temp folder. Nothing it writes lands in the repo.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { stringify } from 'yaml';

export const FIXTURE_PY = `def solve(x):
    # region show
    return x + 1
    # endregion
`;

/** The text `extractShown` keeps from `FIXTURE_PY`. */
export const FIXTURE_PY_SHOWN = '    return x + 1';

export const EXAMPLE_FIXTURE_FILES: Record<string, string> = {
  'examples/python/solution.py': FIXTURE_PY,
  'examples/python/test_solution.py': 'from solution import solve\n\n\ndef test_solve():\n    assert solve(1) == 2\n',
  'examples/javascript/solution.js': 'export const solve = (x) => x + 1;\n',
  'examples/javascript/solution.test.js': "import { solve } from './solution.js';\n",
  'examples/go/solution.go': 'package solution\n\nfunc Solve(x int) int { return x + 1 }\n',
  'examples/go/solution_test.go': 'package solution\n',
};

/** Options the same length, so no answer stands out by size. */
function choiceOptions() {
  return [
    { id: 'a', text: 'Claim about a', why: 'This one is wrong.' },
    { id: 'b', text: 'Claim about b', why: 'This one is right.' },
    { id: 'c', text: 'Claim about c', why: 'This one is wrong.' },
  ];
}

type Difficulty = 1 | 2 | 3;

/** A multiple-choice pool question whose options are all the same length. */
export function choiceQuestion(id: string, concept: string, difficulty: Difficulty) {
  return {
    id,
    question: `Which claim holds for question ${id}?`,
    options: choiceOptions(),
    answer: 'b',
    concept,
    difficulty,
  };
}

export function trueFalseQuestion(id: string, concept: string, difficulty: Difficulty, answer: boolean) {
  return {
    id,
    format: 'truefalse',
    question: `Statement ${id} is worded as a claim.`,
    answer,
    why: 'Because the statement says so.',
    concept,
    difficulty,
  };
}

export function matchQuestion(id: string, concept: string, difficulty: Difficulty) {
  return {
    id,
    format: 'match',
    question: `Match each item for ${id}.`,
    pairs: [
      { left: 'Left one', right: 'Right one' },
      { left: 'Left two', right: 'Right two' },
      { left: 'Left three', right: 'Right three' },
    ],
    why: 'Each left side has one right side.',
    concept,
    difficulty,
  };
}

/**
 * A valid lesson with 15 questions (one check plus 14 pool entries, three of them at difficulty 3),
 * two concepts, a hook, a check, and an example step. Question IDs start with `prefix`.
 */
export function lessonFixture(id = 'l1', prefix = 'lf') {
  const concepts = ['alpha', 'beta'];
  const pool: unknown[] = [];
  for (let n = 1; n <= 14; n++) {
    const qid = `${prefix}-pool-${n}`;
    const concept = concepts[n % 2] as string;
    const difficulty: Difficulty = n <= 3 ? 3 : n % 2 === 0 ? 2 : 1;
    if (n <= 8) pool.push(choiceQuestion(qid, concept, difficulty));
    else if (n <= 11) pool.push(trueFalseQuestion(qid, concept, difficulty, n !== 10));
    else pool.push(matchQuestion(qid, concept, difficulty));
  }
  return {
    id,
    title: 'Lesson one',
    sources: [{ title: 'Docs', url: 'https://example.com/docs' }],
    concepts: [
      { id: 'alpha', title: 'Alpha' },
      { id: 'beta', title: 'Beta' },
    ],
    steps: [
      {
        id: 'intro',
        kind: 'hook',
        title: 'Intro',
        body: 'A short intro.',
        figure: { name: 'coats', caption: 'Fig. 1 · Coats on pegs' },
      },
      {
        id: `${prefix}-check-1`,
        kind: 'check',
        question: 'Which claim holds for the check?',
        body: 'Pick the claim that holds.',
        figure: { name: 'coats', caption: 'Fig. 2 · Coats again' },
        options: choiceOptions(),
        answer: 'b',
        again: { question: 'Which claim holds this time?', options: choiceOptions(), answer: 'b' },
        hints: ['Look at the first claim.', 'Look at the second claim.'],
        concept: 'alpha',
        difficulty: 2,
      },
      {
        id: 'code',
        kind: 'example',
        title: 'In code',
        body: 'Here it is in code.',
        figure: { name: 'coats', caption: 'Fig. 3 · The same idea' },
        pseudo: 'set x to x plus 1',
      },
    ],
    pool,
  };
}

/** A valid puzzle: three blocks in one valid order. */
export function puzzleFixture() {
  return {
    prompt: 'Put the blocks in order.',
    blocks: [
      { id: 'a', text: 'First block' },
      { id: 'b', text: 'Second block' },
      { id: 'c', text: 'Third block' },
    ],
    rules: [
      { type: 'first', block: 'a', why: 'It has to start.' },
      { type: 'before', a: 'b', b: 'c', why: 'B has to come before C.' },
    ],
    answer: ['a', 'b', 'c'],
    hints: ['Start with the first block.', 'Then the second.'],
  };
}

/** A valid mock with one multiple-choice step. */
export function mockFixture(id = 'm1') {
  return {
    id,
    title: 'Mock one',
    summary: 'A small design to practise on.',
    kind: 'system-design',
    minutes: 5,
    problem: 'Design a small thing.',
    reference: 'A small reference design.',
    sources: [{ title: 'Docs', url: 'https://example.com/docs' }],
    steps: [
      {
        id: 's1',
        title: 'Pick',
        body: 'Pick the best option.',
        minutes: 5,
        hints: ['One nudge.', 'Another nudge.'],
        rubric: ['Names no part.', 'Names the parts.', 'Names the parts and why.'],
        exercise: { type: 'choice', prompt: 'Which claim holds?', options: choiceOptions(), answer: 'b' },
      },
    ],
  };
}

/**
 * Adds a lesson folder to unit `u1` of a tree being built: the lesson, its stub figures, and the
 * six example files, and lists it in `unit.yaml`.
 */
export function addLesson(files: Record<string, unknown>, id: string, prefix: string): void {
  const dir = `courses/c1/u1/${id}`;
  files[`${dir}/lesson.yaml`] = lessonFixture(id, prefix);
  files[`${dir}/figures.tsx`] = 'export default {};\n';
  for (const [name, text] of Object.entries(EXAMPLE_FIXTURE_FILES)) files[`${dir}/${name}`] = text;
  (files['courses/c1/u1/unit.yaml'] as { lessons: string[] }).lessons.push(id);
}

const created: string[] = [];

/** Removes every tree made so far. Tests call this in `afterAll`. */
export function removeFixtureTrees(): void {
  for (const dir of created.splice(0)) rmSync(dir, { recursive: true, force: true });
}
process.on('exit', removeFixtureTrees);

/**
 * Writes a minimal valid tree and returns the `content/` path. Keys of `files` are paths under
 * `content/`; object values are written as YAML and string values as they are. `edit` can change,
 * add, or delete (`delete files[key]`) entries before anything is written.
 */
export function makeContentTree(edit?: (files: Record<string, unknown>) => void): string {
  const files: Record<string, unknown> = {
    'path.yaml': { id: 'interview-ready', title: 'Interview ready', courses: ['c1'] },
    'courses/c1/course.yaml': { id: 'c1', title: 'Course one', summary: 'The first course.', units: ['u1'] },
    'courses/c1/u1/unit.yaml': { id: 'u1', title: 'Unit one', lessons: ['l1'] },
    'courses/c1/u1/l1/lesson.yaml': lessonFixture('l1', 'lf'),
    'courses/c1/u1/l1/figures.tsx': 'export default {};\n',
    ...Object.fromEntries(
      Object.entries(EXAMPLE_FIXTURE_FILES).map(([name, text]) => [`courses/c1/u1/l1/${name}`, text]),
    ),
  };
  edit?.(files);

  const base = mkdtempSync(join(tmpdir(), 'swk-content-'));
  created.push(base);
  const root = join(base, 'content');
  mkdirSync(root, { recursive: true });
  for (const [name, value] of Object.entries(files)) {
    const file = join(root, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, typeof value === 'string' ? value : stringify(value));
  }
  return root;
}
