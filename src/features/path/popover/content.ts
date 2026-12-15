// Popover copy for a building. Pure: no DOM, no store runtime (type imports only).
import type { LessonSummary } from '@/content/types';
import type { PathLesson, PathUnit } from '../model';
import { diagnosticHref, lessonHref, reviewHref } from '../routes';
import type { StepPosition } from '../steps';

export type PopoverActionKind = 'start' | 'diagnostic' | 'resume' | 'practice' | 'review';
export interface PopoverAction {
  kind: PopoverActionKind;
  label: string;
  href: string;
  variant: 'primary' | 'secondary' | 'quiet';
  ariaLabel?: string;
}
export interface PopoverContent {
  label: string;
  kicker: string;
  title: string;
  body: string;
  actions: PopoverAction[];
}
export interface PopoverInput {
  unit: PathUnit;
  lesson: PathLesson;
  summary: Pick<LessonSummary, 'summary' | 'concepts'> | undefined;
  /** In progress only. */
  position: StepPosition | null;
  /** YYYY-MM-DD, built only. */
  nextReview: string | null;
  /** YYYY-MM-DD. */
  today: string;
}
export type NextReviewLookup = (lessonId: string) => string | null;

/** Until the review-and-mastery view exists. */
export const noNextReview: NextReviewLookup = () => null;

const DAY_MS = 86_400_000;

function parseDay(day: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return t;
}

/** `today`, `tomorrow`, `in <d> days` (2 to 13), or `in <n> weeks`. Null when either date is invalid. */
export function relativeDay(day: string, today: string): string | null {
  const a = parseDay(day);
  const b = parseDay(today);
  if (a === null || b === null) return null;
  const days = Math.round((a - b) / DAY_MS);
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days < 14) return `in ${days} days`;
  return `in ${Math.round(days / 7)} weeks`;
}

const list = new Intl.ListFormat('en', { type: 'conjunction' });

export function popoverContent(input: PopoverInput): PopoverContent {
  const { unit, lesson, summary, position, nextReview, today } = input;
  const state = lesson.state;
  const href = lessonHref(unit, lesson.id);
  const n = unit.lessons.findIndex((l) => l.id === lesson.id) + 1;
  const head = (stateText: string) => `${unit.title} · Lesson ${n} · ${stateText}`;
  const base = { label: lesson.title, title: lesson.title };

  if (state.kind === 'not-started') {
    const concepts = summary?.concepts ?? [];
    const body =
      summary?.summary ??
      (concepts.length > 0 ? `Covers ${list.format(concepts.map((c) => c.title))}.` : '');
    return {
      ...base,
      kicker: head('Not started'),
      body,
      actions: [
        { kind: 'start', label: 'Start', href, variant: 'primary' },
        {
          kind: 'diagnostic',
          label: 'Already know this?',
          href: diagnosticHref(unit),
          variant: 'quiet',
          ariaLabel: `Already know this? Take the ${unit.title} diagnostic`,
        },
      ],
    };
  }
  if (state.kind === 'in-progress') {
    return {
      ...base,
      kicker: head('In progress'),
      body: position ? `Step ${position.n} of ${position.of}. Your place is saved.` : 'Your place is saved.',
      actions: [{ kind: 'resume', label: 'Resume', href, variant: 'primary' }],
    };
  }
  if (state.due) {
    return {
      ...base,
      kicker: head('Due for review'),
      body: 'This one is fading. A quick review lifts it back up.',
      actions: [{ kind: 'review', label: 'Review now', href: reviewHref(lesson.id), variant: 'primary' }],
    };
  }
  const when = nextReview === null ? null : relativeDay(nextReview, today);
  return {
    ...base,
    kicker: head(`Level ${state.level} of 3`),
    body: when === null ? 'Built. Practice it any time.' : `Next review ${when}.`,
    actions: [{ kind: 'practice', label: 'Practice', href, variant: 'secondary' }],
  };
}
