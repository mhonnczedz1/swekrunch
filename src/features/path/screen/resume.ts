// Resume bar and Up next copy. Pure: no DOM, no React, no store runtime (type imports only).
import type { ViewResult } from '@/store';
import type { PathModel, PathUnit } from '../model';
import { lessonHref } from '../routes';
import type { StepPosition } from '../steps';

export interface ResumeTarget {
  lessonId: string;
  title: string;
  unit: PathUnit;
  reason: 'resume' | 'next';
}
export interface ResumeCopy {
  href: string;
  kicker: string;
  title: string;
  actionLabel: string;
  ariaLabel: string;
}

/** Null when `upNext` is null or names a lesson that isn't drawn. */
export function resumeTarget(model: PathModel, upNext: ViewResult<'lessons'>['upNext']): ResumeTarget | null {
  if (!upNext) return null;
  for (const unit of model.units) {
    const lesson = unit.lessons.find((l) => l.id === upNext.lesson);
    if (lesson) return { lessonId: lesson.id, title: lesson.title, unit, reason: upNext.reason };
  }
  return null;
}

export function resumeCopy(target: ResumeTarget, position: StepPosition | null): ResumeCopy {
  const href = lessonHref(target.unit, target.lessonId);
  const { title } = target;
  if (target.reason === 'resume') {
    const step = position ? `step ${position.n} of ${position.of}` : null;
    return {
      href,
      kicker: step ? `Resume · ${step}` : 'Resume',
      title,
      actionLabel: 'Go',
      ariaLabel: step ? `Resume ${title}, ${step}` : `Resume ${title}`,
    };
  }
  return {
    href,
    kicker: `Up next · ${target.unit.title}`,
    title,
    actionLabel: 'Go',
    ariaLabel: `Start ${title}, up next in ${target.unit.title}`,
  };
}
