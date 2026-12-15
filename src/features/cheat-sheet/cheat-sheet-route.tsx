'use client';
import { Suspense, use } from 'react';
import { content } from '@/content';
import type { RuleEntry } from '@/content/types';
import { useView } from '@/store/hooks';
import { lessonHref } from '../links';
import { CheatSheetPage } from './cheat-sheet-page';

// One promise for the whole page's lifetime, so `use()` never re-suspends on a re-render.
let rulesPromise: Promise<RuleEntry[]> | null = null;
function rulesOnce(): Promise<RuleEntry[]> {
  rulesPromise ??= content.loadRules();
  return rulesPromise;
}

function Loaded() {
  const rules = use(rulesOnce());
  const saved = useView('cheatSheet');
  const lessons = useView('lessons');
  if (!saved || !lessons) return null; // wait for the store, so the empty state never flashes
  const next = lessons.upNext ? content.getLesson(lessons.upNext.lesson) : undefined;
  const upNext = next ? { title: next.title, href: lessonHref(next) } : null;
  return <CheatSheetPage catalog={content.catalog} rules={rules} saved={saved} upNext={upNext} />;
}

export function CheatSheetRoute() {
  return (
    <Suspense fallback={null}>
      <Loaded />
    </Suspense>
  );
}
