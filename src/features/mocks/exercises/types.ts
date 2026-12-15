import type { MockExercise } from '@/content/schema';

export type Verdict = 'right' | 'partly' | 'wrong';
export type Fill = 'empty' | 'partial' | 'complete';
/** `ref` is an option, item, or endpoint ID, or 'worth-it' | 'value'. */
export interface ExerciseNote {
  ref: string;
  ok: boolean;
  label: string;
  why: string;
}
export interface ExerciseResult {
  verdict: Verdict;
  notes: ExerciseNote[];
}
export type ExerciseType = MockExercise['type'];
export type ExerciseOf<K extends ExerciseType> = Extract<MockExercise, { type: K }>;
export interface AnswerMap {
  choice: { option: string | null };
  /** In the order picked. */
  pick: { options: string[] };
  targets: { options: string[]; values: Record<string, number | null> };
  numeric: { worthIt: boolean | null; value: number | null };
  order: { placed: string[] };
  api: { endpoints: Record<string, string[]> };
  'deep-dives': { picks: Record<string, string | null> };
}
export type AnswerOf<K extends ExerciseType> = AnswerMap[K];
export interface ExerciseLogic<K extends ExerciseType> {
  empty(ex: ExerciseOf<K>): AnswerOf<K>;
  /** Never throws: a bad shape gives empty(); unknown IDs and repeats are dropped; picks are cut to max. */
  restore(ex: ExerciseOf<K>, raw: unknown): AnswerOf<K>;
  fill(ex: ExerciseOf<K>, answer: AnswerOf<K>): Fill;
  check(ex: ExerciseOf<K>, answer: AnswerOf<K>): ExerciseResult;
  reveal(ex: ExerciseOf<K>): AnswerOf<K>;
}
