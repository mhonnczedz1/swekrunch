import type { MockExercise } from '@/content/schema';
import { apiLogic } from './api';
import { choiceLogic } from './choice';
import { deepDivesLogic } from './deep-dives';
import { numericLogic } from './numeric';
import { orderLogic } from './order';
import { pickLogic } from './pick';
import { targetsLogic } from './targets';
import type { ExerciseLogic, ExerciseResult, ExerciseType, Fill } from './types';

export const EXERCISE_LOGIC: { [K in ExerciseType]: ExerciseLogic<K> } = {
  choice: choiceLogic,
  pick: pickLogic,
  targets: targetsLogic,
  numeric: numericLogic,
  order: orderLogic,
  api: apiLogic,
  'deep-dives': deepDivesLogic,
};

// One loosely typed lookup keeps the dispatch below short. The type tag picks the kit.
const kit = (ex: MockExercise) => EXERCISE_LOGIC[ex.type] as unknown as {
  empty(e: MockExercise): unknown;
  restore(e: MockExercise, raw: unknown): unknown;
  fill(e: MockExercise, a: unknown): Fill;
  check(e: MockExercise, a: unknown): ExerciseResult;
  reveal(e: MockExercise): unknown;
};

export const emptyAnswer = (ex: MockExercise): unknown => kit(ex).empty(ex);
export const restoreAnswer = (ex: MockExercise, raw: unknown): unknown => kit(ex).restore(ex, raw);
export const fillOf = (ex: MockExercise, answer: unknown): Fill => kit(ex).fill(ex, answer);
export const checkExercise = (ex: MockExercise, answer: unknown): ExerciseResult => kit(ex).check(ex, answer);
export const revealAnswer = (ex: MockExercise): unknown => kit(ex).reveal(ex);
