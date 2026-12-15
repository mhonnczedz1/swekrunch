'use client';
import { useEffect, useState } from 'react';
import type { LessonStep, StepsLookup } from './steps';

type Steps = readonly LessonStep[] | null;
const caches = new WeakMap<StepsLookup, Map<string, Promise<Steps>>>();

function load(lessonId: string, lookup: StepsLookup): Promise<Steps> {
  let cache = caches.get(lookup);
  if (!cache) caches.set(lookup, (cache = new Map()));
  let p = cache.get(lessonId);
  if (!p) {
    p = lookup(lessonId).then(
      (steps): Steps => steps,
      (): Steps => {
        cache.delete(lessonId); // a failure is not remembered, so a later lookup retries
        return null;
      },
    );
    cache.set(lessonId, p);
  }
  return p;
}

/**
 * `undefined` while loading, `null` for no lesson or a lookup that fails, else the steps.
 * A failed lookup is not cached, so a later mount retries it.
 * `lookup` must have a stable identity (a module constant or memoized): it is an effect
 * dependency and a cache key, so a new function each render reloads and can loop.
 */
export function useLessonSteps(lessonId: string | null, lookup: StepsLookup): Steps | undefined {
  const [answer, setAnswer] = useState<{ lessonId: string; lookup: StepsLookup; steps: Steps } | null>(null);

  useEffect(() => {
    if (lessonId === null) return;
    let live = true;
    void load(lessonId, lookup).then((steps) => {
      if (live) setAnswer({ lessonId, lookup, steps });
    });
    return () => {
      live = false;
    };
  }, [lessonId, lookup]);

  if (lessonId === null) return null;
  return answer && answer.lessonId === lessonId && answer.lookup === lookup ? answer.steps : undefined;
}
