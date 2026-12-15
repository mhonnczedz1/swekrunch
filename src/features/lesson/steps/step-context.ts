import type { AppendableType, NewEvent } from '@/store';
import type { LessonDraft } from '../draft';
import type { CheckResult, PuzzleResult, RunResults } from '../run';

/** What a step that owns the footer button hands the player. */
export interface StepAction {
  key: string;
  /** The Check button is enabled. */
  enabled: boolean;
  run(): void;
}

/** What the player gives the Check, Again, and Build steps. */
export interface StepContext {
  lessonId: string;
  draft: LessonDraft;
  results: RunResults;
  updateDraft(change: (d: LessonDraft) => LessonDraft): void;
  recordCheck(id: string, result: CheckResult, again: boolean): void;
  recordPuzzle(id: string, result: PuzzleResult): void;
  /** Appends an event; a failed save shows the status line and never throws. */
  append<T extends AppendableType>(event: NewEvent<T>): void;
  advance(): void;
  bind(action: StepAction | null): void;
  /** True while a dialog is open: the footer button ignores presses (set in the handler, not an effect). */
  block(on: boolean): void;
}
