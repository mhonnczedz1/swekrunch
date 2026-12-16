'use client';

import Link from 'next/link';
import type { ReactElement } from 'react';
import type { NavFacts } from '@/features/nav/facts';
import type { ViewResult } from '@/store';
import { ButtonLink, Card, Kicker, ProgressBar, StepProgress } from '@/ui';
import type { PathModel } from '../model';
import { stepPosition } from '../steps';
import type { StepsLookup } from '../steps';
import { useLessonSteps } from '../use-lesson-steps';
import type { ResumeTarget } from './resume';
import styles from './screen.module.css';
import { courseCard, dailyLine, reviewCard, ruleLine, upNextCard } from './today';

export interface TodayPanelProps {
  model: PathModel;
  target: ResumeTarget | null;
  lessons: ViewResult<'lessons'>;
  facts: NavFacts;
  /** Needs a stable identity. */
  steps: StepsLookup;
  pathTitle: string;
}

/** The right panel at 900px and wider. Each card is drawn only when its data exists. */
export function TodayPanel({ model, target, lessons, facts, steps, pathTitle }: TodayPanelProps): ReactElement {
  const loaded = useLessonSteps(target?.reason === 'resume' ? target.lessonId : null, steps);
  const lastStepId = target ? (lessons.lessons[target.lessonId]?.lastStepId ?? null) : null;
  const upNext = target ? upNextCard(target, stepPosition(loaded ?? null, lastStepId), loaded ?? null) : null;
  const review = facts.reviewDue ? reviewCard(facts.reviewDue, model) : null;
  const course = courseCard(model, pathTitle);
  const rule = facts.cheatSheet ? ruleLine(facts.cheatSheet) : null;
  return (
    <aside aria-label="Today" className={styles.panel}>
      {facts.streak !== null && (
        <Link href="/progress" className={styles.streakCard} aria-label={`${facts.streak} day streak`}>
          <b aria-hidden="true">{facts.streak}</b>
          <span aria-hidden="true">day streak</span>
        </Link>
      )}
      {facts.daily && (
        <Link href="/daily" className={styles.daily} data-done={facts.daily.done ? 'true' : undefined}>
          <span>{dailyLine(facts.daily)}</span>
          <span aria-hidden="true" className={styles.chev}>
            ›
          </span>
        </Link>
      )}
      {upNext && (
        <Card as="section" tone="hot" aria-label="Up next">
          <Kicker>{upNext.kicker}</Kicker>
          <h2 className={styles.cardTitle}>{upNext.title}</h2>
          {upNext.bars && (
            <div className={styles.steps}>
              <StepProgress steps={upNext.bars} label="Lesson progress" size="card" />
            </div>
          )}
          <ButtonLink href={upNext.href}>{upNext.actionLabel}</ButtonLink>
        </Card>
      )}
      {review && (
        <Card as="section" aria-label="Review">
          <Kicker tone="muted">Review</Kicker>
          <h2 className={styles.cardTitle}>{review.title}</h2>
          {review.body && <p className={styles.cardText}>{review.body}</p>}
          {review.action && (
            <ButtonLink href={review.action.href} variant="secondary">
              {review.action.label}
            </ButtonLink>
          )}
        </Card>
      )}
      {course && (
        <Card as="section" aria-label="Course progress">
          <Kicker tone="muted">{course.kicker}</Kicker>
          <h2 className={styles.cardTitle}>{course.title}</h2>
          <p className={styles.cardText}>{course.line}</p>
          <ProgressBar value={course.built} max={course.total} label="Course progress" />
        </Card>
      )}
      {rule && (
        <Card as="section" aria-label="Cheat sheet">
          <Kicker tone="muted">Cheat sheet</Kicker>
          <Link href="/cheat-sheet" className={styles.ruleLink}>
            {rule}
          </Link>
        </Card>
      )}
    </aside>
  );
}
