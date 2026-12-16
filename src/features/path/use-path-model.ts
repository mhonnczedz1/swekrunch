'use client';
import { useMemo } from 'react';
import { content as defaultContent } from '@/content';
import { useView } from '@/store/hooks';
import { buildPathModel, noMastery } from './model';
import type { MasteryLookup, PathContent, PathModel } from './model';

/**
 * Undefined until the `lessons` view answers, then the path model from content and progress.
 * Memoized on the view result, so a new view value gives a new model.
 */
export function usePathModel(content?: PathContent, mastery?: MasteryLookup): PathModel | undefined {
  const lessons = useView('lessons');
  return useMemo(
    () => (lessons ? buildPathModel(content ?? defaultContent, { lessons, mastery: mastery ?? noMastery }) : undefined),
    [lessons, content, mastery],
  );
}
