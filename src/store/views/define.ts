import type { ViewEvent } from '../events';

export interface LessonRef {
  course: string;
  unit: string;
  lesson: string;
}

/** The lessons in path order. */
export interface CatalogIndex {
  lessons: readonly LessonRef[];
}

export interface ViewContext {
  /**
   * Fixed when the view is computed. A result is recomputed only when the store version or the local
   * day changes, so a view must not depend on elapsed time within a day (for example, "active in the
   * last hour").
   */
  readonly now: number;
  readonly today: string; // localDay(now)
  readonly catalog: CatalogIndex;
  /** Another view's result for the same events. A cycle throws. */
  view<R>(def: ViewDef<string, R>): R;
}

export interface ViewDef<N extends string = string, R = unknown> {
  readonly name: N;
  /** Pure: no `Date.now()`, `Math.random()` or I/O. R must be structured-cloneable. */
  compute(events: readonly ViewEvent[], ctx: ViewContext): R;
}

export function defineView<const N extends string, R>(def: ViewDef<N, R>): ViewDef<N, R> {
  return def;
}
