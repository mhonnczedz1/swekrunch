'use client';
import type { ContentApi } from '@/content/types';
import type { ViewResult } from '@/store';
import { ButtonLink, Kicker, Popover } from '@/ui';
import type { PopoverCloseReason } from '@/ui';
import type { PathModel } from '../model';
import { stepPosition } from '../steps';
import type { StepsLookup } from '../steps';
import { useLessonSteps } from '../use-lesson-steps';
import { popoverContent } from './content';
import type { NextReviewLookup, PopoverContent } from './content';
import styles from './lesson-popover.module.css';
import type { OpenPopover } from './use-path-popover';

export function LessonPopoverBody({ content }: { content: PopoverContent }) {
  return (
    <>
      <Kicker tone="accent">{content.kicker}</Kicker>
      <h2 className={styles.title}>{content.title}</h2>
      {content.body !== '' && <p className={styles.body}>{content.body}</p>}
      <div className={styles.actions}>
        {content.actions.map((a) => (
          <ButtonLink key={a.kind} href={a.href} variant={a.variant} size="md" aria-label={a.ariaLabel}>
            {a.label}
          </ButtonLink>
        ))}
      </div>
    </>
  );
}

export interface PathPopoverProps {
  open: OpenPopover | null;
  model: PathModel;
  lessons: ViewResult<'lessons'>;
  content: Pick<ContentApi, 'getLesson'>;
  /** Needs a stable identity: create it once at module scope. */
  steps: StepsLookup;
  nextReview: NextReviewLookup;
  today: string;
  onClose: (reason: PopoverCloseReason) => void;
}

export function PathPopover({ open, model, lessons, content, steps, nextReview, today, onClose }: PathPopoverProps) {
  let found: { unit: PathModel['units'][number]; lesson: PathModel['units'][number]['lessons'][number] } | null = null;
  if (open) {
    for (const unit of model.units) {
      const lesson = unit.lessons.find((l) => l.id === open.lessonId);
      if (lesson) {
        found = { unit, lesson };
        break;
      }
    }
  }
  const inProgress = found?.lesson.state.kind === 'in-progress';
  const loaded = useLessonSteps(inProgress && found ? found.lesson.id : null, steps);

  if (!open || !found) return null;
  const { unit, lesson } = found;
  const lastStepId = Object.hasOwn(lessons.lessons, lesson.id) ? lessons.lessons[lesson.id].lastStepId : null;
  const popover = popoverContent({
    unit,
    lesson,
    summary: content.getLesson(lesson.id),
    position: inProgress ? stepPosition(loaded ?? null, lastStepId) : null,
    nextReview: lesson.state.kind === 'built' ? nextReview(lesson.id) : null,
    today,
  });
  return (
    <Popover open anchor={open.anchor} label={popover.label} onClose={onClose}>
      <LessonPopoverBody content={popover} />
    </Popover>
  );
}
