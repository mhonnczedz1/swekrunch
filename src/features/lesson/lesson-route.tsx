'use client';
import { Suspense, use } from 'react';
import { useRouter } from 'next/navigation';
import { content } from '@/content';
import { useLessonFigures } from '@/content/use-lesson-figures';
import type { BuiltLesson } from '@/content/types';
import { LessonPlayer } from './player';
import type { PlayerUnit } from './player';

/** Where Exit goes: back when this tab has somewhere to go back to, else the path home. */
export function exitTarget(historyLength: number): 'back' | 'home' {
  return historyLength > 1 ? 'back' : 'home';
}

// One promise per lesson for the page's lifetime, so `use()` never re-suspends on a re-render.
const lessonPromises = new Map<string, Promise<BuiltLesson>>();
function lessonOnce(id: string): Promise<BuiltLesson> {
  let p = lessonPromises.get(id);
  if (!p) {
    p = content.loadLesson(id);
    lessonPromises.set(id, p);
  }
  return p;
}

function Loaded({ lessonId }: { lessonId: string }) {
  const router = useRouter();
  const lesson = use(lessonOnce(lessonId));
  const figures = useLessonFigures(lessonId);
  const found = content.getUnit(lesson.unitId);
  const unit: PlayerUnit = {
    courseId: lesson.courseId,
    id: lesson.unitId,
    title: found?.title ?? lesson.unitId,
    lessonIds: found?.lessons ?? [lesson.id],
  };
  return (
    <LessonPlayer
      lesson={lesson}
      figures={figures}
      unit={unit}
      backHref="/"
      onExit={() => (exitTarget(window.history.length) === 'back' ? router.back() : router.push('/'))}
    />
  );
}

export function LessonRoute({ lessonId }: { lessonId: string }) {
  return (
    <Suspense fallback={null}>
      <Loaded lessonId={lessonId} />
    </Suspense>
  );
}
