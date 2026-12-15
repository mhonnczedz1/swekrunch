'use client';
import { use } from 'react';
import { content } from './index.ts';
import type { LessonFigures } from './figures.ts';
import type { Id } from './schema/index.ts';

const cache = new Map<Id, Promise<LessonFigures>>();

/** A lesson's figure components. Suspends until `figures.tsx` has loaded; `{}` for a lesson without one. */
export function useLessonFigures(lessonId: Id): LessonFigures {
  let promise = cache.get(lessonId);
  if (!promise) {
    promise = content.loadLessonFigures(lessonId);
    cache.set(lessonId, promise);
  }
  return use(promise);
}
