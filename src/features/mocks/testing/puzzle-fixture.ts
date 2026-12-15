import { MockExerciseSchema, PuzzleSchema, type Puzzle } from '@/content/schema';
import type { ExerciseOf } from '../exercises/types';

/** Three blocks that must go a, b, c. Rules: `first a`, then `before b c`. */
export const ABC_PUZZLE: Puzzle = PuzzleSchema.parse({
  prompt: 'Put the steps of a library loan in order.',
  blocks: [
    { id: 'a', text: 'Scan the library card' },
    { id: 'b', text: 'Scan the book' },
    { id: 'c', text: 'Print the due date slip' },
  ],
  rules: [
    { type: 'first', block: 'a', why: 'The card says who is borrowing, so it comes first.' },
    { type: 'before', a: 'b', b: 'c', why: 'The slip shows the book, so the book is scanned before it prints.' },
  ],
  answer: ['a', 'b', 'c'],
  hints: ['Start with who.', 'Print last.'],
});

/** A second puzzle with its own block IDs: x, y, z, plus a distractor `q`. Rules: `first x`, `before y z`. */
export const XYZ_PUZZLE: Puzzle = PuzzleSchema.parse({
  prompt: 'Put the steps of a book return in order.',
  blocks: [
    { id: 'x', text: 'Scan the returned book' },
    { id: 'y', text: 'Check the book for damage' },
    { id: 'z', text: 'Put the book on the shelf' },
    { id: 'q', text: 'Charge a late fee to every patron', distractor: 'Only late returns pay a fee.' },
  ],
  rules: [
    { type: 'first', block: 'x', why: 'The scan opens the return.' },
    { type: 'before', a: 'y', b: 'z', why: 'A damaged book must not go back on the shelf unchecked.' },
  ],
  answer: ['x', 'y', 'z'],
  hints: ['Scan first.', 'Shelve last.'],
});

export const ORDER_EXERCISE = MockExerciseSchema.parse({
  type: 'order',
  puzzle: ABC_PUZZLE,
}) as ExerciseOf<'order'>;

/** Two endpoints, `create` (blocks a, b, c) and `read` (blocks x, y, z, and the distractor q). */
export const API_EXERCISE = MockExerciseSchema.parse({
  type: 'api',
  prompt: 'Order the steps behind each call.',
  endpoints: [
    { id: 'create', puzzle: ABC_PUZZLE },
    { id: 'read', puzzle: XYZ_PUZZLE },
  ],
}) as ExerciseOf<'api'>;

/** An order exercise whose puzzle has the distractor `q` (blocks x, y, z, q). */
export const ORDER_DISTRACTOR_EXERCISE = MockExerciseSchema.parse({
  type: 'order',
  puzzle: XYZ_PUZZLE,
}) as ExerciseOf<'order'>;
