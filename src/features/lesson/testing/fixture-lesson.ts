import type { BuiltLesson } from '@/content/types';
import type { CatalogIndex } from '@/store/views/define';
import { REFERENCE_PUZZLE } from '@/features/puzzle/testing/reference-puzzle';

// Test data: an original lesson that covers every step kind. The real lesson comes from content.
// Every field is written out, including the schema defaults, because this is the parsed shape.

const box = (caption: string, label?: string) => ({
  name: 'fxBox',
  caption,
  ...(label ? { props: { label } } : {}),
});

export const FIXTURE_LESSON: BuiltLesson = {
  id: 'fx-lesson',
  courseId: 'fx-course',
  unitId: 'fx-unit',
  title: 'Fixture lesson',
  summary: 'A lesson made of test data.',
  sources: [{ title: 'Fixture source', url: 'https://example.com/fixture' }],
  concepts: [{ id: 'fx-concept', title: 'Fixture concept' }],
  steps: [
    {
      id: 'fx-hook',
      kind: 'hook',
      title: 'The coat hooks',
      body: ':::analogy\nA row of coat hooks is a small shelf with a **name** above each peg.\n:::\n\nYou look up a coat by its name, not by walking the row.',
      figure: box('A row of hooks', 'hooks'),
    },
    {
      id: 'fx-explain',
      kind: 'explain',
      title: 'Why the name helps',
      body: 'A name turns a search into a single step.\n\n[[figure]]\n\n:::card First idea\nThe name points to one peg.\n:::\n\n:::card Second idea\nTwo coats can want the same peg.\n:::\n\n[[figure:chain]]',
      figure: box('One name, one peg', 'peg'),
      figures: { chain: box('Two coats on one peg', 'chain') },
    },
    {
      id: 'fx-see',
      kind: 'see',
      title: 'Watch the pegs fill',
      body: 'Step through three moments.',
      figure: { name: 'fxFrames', caption: 'Pegs filling up', props: { n: 1 } },
      frames: [
        { note: 'One coat is on a peg.', props: { n: 1 } },
        { note: 'A second coat shares it.', props: { n: 2 } },
        { note: 'The row is nearly full.', props: { n: 3 } },
      ],
    },
    {
      id: 'fx-check-choice',
      kind: 'check',
      format: 'choice',
      question: 'Which step finds a coat fastest?',
      body: 'Think about the hooks.',
      figure: box('The row again', 'row'),
      options: [
        { id: 'a', text: 'Walk the whole row', why: 'Walking the row looks at every peg.' },
        { id: 'b', text: 'Go to the peg with the name', why: 'The name points straight at one peg.' },
        { id: 'c', text: 'Ask a friend', why: 'A friend still has to find the coat.' },
        { id: 'd', text: 'Wait for it to fall', why: 'Waiting finds nothing.' },
      ],
      answer: 'b',
      again: {
        question: 'One more time: what finds a coat fastest?',
        format: 'choice',
        options: [
          { id: 'a', text: 'The name above the peg', why: 'The name points at one peg.' },
          { id: 'b', text: 'Checking every peg', why: 'That looks at every peg.' },
          { id: 'c', text: 'Guessing', why: 'A guess can miss.' },
        ],
        answer: 'a',
      },
      hints: ['Think about what the name is for.', 'The name tells you which peg to open first.'],
      concept: 'fx-concept',
      difficulty: 1,
    },
    {
      id: 'fx-check-tf',
      kind: 'check',
      format: 'truefalse',
      question: 'Two coats can never share a peg.',
      body: 'Think about a busy day.',
      figure: box('A crowded peg', 'crowd'),
      answer: false,
      why: 'Two names can land on the same peg, so a peg can hold more than one coat.',
      again: {
        question: 'True or false: a peg can hold two coats.',
        format: 'truefalse',
        answer: true,
        why: 'Two names can land on the same peg.',
      },
      hints: ['Two names can look the same to the hook maker.', 'It happens on busy days.'],
      concept: 'fx-concept',
      difficulty: 1,
    },
    {
      id: 'fx-check-match',
      kind: 'check',
      format: 'match',
      question: 'Match each word to its meaning.',
      body: 'Pair the left side with the right.',
      figure: box('Words and meanings', 'pairs'),
      pairs: [
        { left: 'Peg', right: 'One slot' },
        { left: 'Name', right: 'What you look up' },
        { left: 'Coat', right: 'What you store' },
      ],
      why: 'A peg is a slot, a name is the lookup, and a coat is the stored thing.',
      again: {
        question: 'Match each word to its meaning, again.',
        format: 'match',
        pairs: [
          { left: 'Row', right: 'All the slots' },
          { left: 'Hook maker', right: 'Turns a name into a peg' },
          { left: 'Full row', right: 'Needs more pegs' },
        ],
        why: 'The row holds the slots, the maker picks the peg, and a full row needs more pegs.',
      },
      hints: ['Start with the easiest pair.', 'Each word on the left has exactly one match.'],
      concept: 'fx-concept',
      difficulty: 2,
    },
    {
      id: 'fx-build',
      kind: 'build',
      body: 'Put the pieces in order.',
      puzzle: REFERENCE_PUZZLE,
    },
    {
      id: 'fx-example',
      kind: 'example',
      title: 'Hanging a coat',
      body: 'Here is the idea in code.',
      figure: box('The code, drawn', 'code'),
      pseudo: 'set i = hash(key) mod size(buckets)\nfor each entry in bucket\n  if entry.key == key: return entry.value',
    },
    {
      id: 'fx-probe',
      kind: 'probe',
      question: 'What happens when two names land on one peg?',
      body: 'Say it out loud before you reveal.',
      figure: box('The interviewer waits', 'ask'),
      answer: 'Both coats share the peg, so you check each name on that peg.\n\n[[figure]]',
      answerFigure: box('Two coats on one peg', 'answer'),
      points: ['Name the clash', 'Say how you still find the right coat'],
    },
    {
      id: 'fx-rule',
      kind: 'rule',
      text: 'A name turns a search into one step.',
      body: 'Remember the pegs.',
      figure: box('The rule, drawn', 'rule'),
      spot: false,
    },
    {
      id: 'fx-workshop',
      kind: 'workshop',
      title: 'Research a company',
      body: 'Use the checklist to prepare.',
      tool: 'research',
    },
  ],
  pool: [],
  questions: [
    { q: 'What is a **peg**?', a: 'A slot that holds a coat.' },
    { q: 'Why use `hash`?', a: 'It turns a name into a peg.' },
  ],
  questionPool: [],
  reviewItems: [],
  exampleCode: {
    python: 'def put(key, value):\n    i = hash(key) % len(buckets)',
    javascript: 'function put(key, value) {\n  const i = hash(key) % buckets.length;\n}',
    go: 'func put(key string, value int) {\n\ti := hash(key) % len(buckets)\n}',
  },
};

export const FIXTURE_UNIT = {
  courseId: 'fx-course',
  id: 'fx-unit',
  title: 'Fixture unit',
  lessonIds: ['fx-lesson', 'fx-lesson-2'],
} as const satisfies { courseId: 'fx-course'; id: 'fx-unit'; title: 'Fixture unit'; lessonIds: readonly ['fx-lesson', 'fx-lesson-2'] };

export const FIXTURE_LESSON_CATALOG: CatalogIndex = {
  lessons: [
    { course: 'fx-course', unit: 'fx-unit', lesson: 'fx-lesson' },
    { course: 'fx-course', unit: 'fx-unit', lesson: 'fx-lesson-2' },
  ],
};
