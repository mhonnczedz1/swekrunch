// Right panel and daily card copy. Pure: no DOM, no React, no store runtime (type imports only).
import type { DailyFact, NavFacts } from '@/features/nav/facts';
import type { PathModel } from '../model';
import { lessonHref } from '../routes';
import { stepBars, type LessonStep, type StepPosition } from '../steps';
import type { ResumeTarget } from './resume';

export interface CourseCard {
  kicker: string;
  title: string;
  line: string;
  built: number;
  total: number;
}
/** The course of the suggested unit, else the last course. Null when nothing is drawn. */
export function courseCard(model: PathModel, pathTitle: string): CourseCard | null {
  const hereUnit = model.here ? model.units.find((u) => u.id === model.here!.unitId) : undefined;
  const course = model.courses.find((c) => c.id === hereUnit?.courseId) ?? model.courses[model.courses.length - 1];
  if (!course) return null;
  return {
    kicker: `${pathTitle} · Course ${course.number} of ${course.of}`,
    title: course.title,
    line: `${course.built} of ${course.total} lessons built`,
    built: course.built,
    total: course.total,
  };
}

export interface UpNextCard {
  kicker: string;
  title: string;
  href: string;
  actionLabel: string;
  bars: ReturnType<typeof stepBars> | null;
}
export function upNextCard(
  target: ResumeTarget,
  position: StepPosition | null,
  steps: readonly LessonStep[] | null,
): UpNextCard {
  const base = {
    kicker: `Up next · ${target.unit.title}`,
    title: target.title,
    href: lessonHref(target.unit, target.lessonId),
  };
  if (target.reason === 'next') return { ...base, actionLabel: 'Start', bars: null };
  return {
    ...base,
    actionLabel: position ? `Resume · step ${position.n}` : 'Resume',
    bars: position && steps ? stepBars(steps, position) : null,
  };
}

export interface ReviewCard {
  title: string;
  body: string | null;
  action: { label: 'Start review'; href: '/review' } | null;
}
function joinAnd(items: readonly string[]): string {
  if (items.length <= 2) return items.join(' and ');
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}
export function reviewCard(due: NonNullable<NavFacts['reviewDue']>, model: PathModel): ReviewCard {
  const ids = new Set(due.lessons);
  let count = 0;
  const units: string[] = [];
  for (const unit of model.units) {
    const n = unit.lessons.filter((l) => ids.has(l.id)).length;
    if (n > 0) {
      count += n;
      units.push(unit.title);
    }
  }
  if (count === 0) return { title: 'Nothing due', body: null, action: null };
  return {
    title: `${count} ${count === 1 ? 'lesson' : 'lessons'} due`,
    body: `From ${joinAnd(units)}.`,
    action: { label: 'Start review', href: '/review' },
  };
}

export function dailyLine(daily: DailyFact): string {
  return daily.done
    ? `Done today, ${daily.done.right} of ${daily.done.of}`
    : `Daily quiz · ${daily.questions} ${daily.questions === 1 ? 'question' : 'questions'}`;
}

export function ruleLine(cheat: NonNullable<NavFacts['cheatSheet']>): string | null {
  if (cheat.count <= 0) return null;
  const head = `${cheat.count} ${cheat.count === 1 ? 'rule' : 'rules'} saved.`;
  return cheat.latest ? `${head} Latest: "${cheat.latest}"` : head;
}
