'use client';

import type { ReactElement } from 'react';
import { ResumeBar } from '@/ui';
import { stepPosition } from '../steps';
import type { StepsLookup } from '../steps';
import { useLessonSteps } from '../use-lesson-steps';
import { resumeCopy } from './resume';
import type { ResumeTarget } from './resume';
import styles from './screen.module.css';

/** The bar fixed above the tab bar on phones. The count comes from the lesson's steps, so it joins the name once they load. */
export function PathResumeBar({
  target,
  lastStepId,
  steps,
}: {
  target: ResumeTarget | null;
  lastStepId: string | null;
  /** Needs a stable identity. */
  steps: StepsLookup;
}): ReactElement | null {
  const loaded = useLessonSteps(target?.reason === 'resume' ? target.lessonId : null, steps);
  if (!target) return null;
  const copy = resumeCopy(target, stepPosition(loaded ?? null, lastStepId));
  return (
    <div className={styles.dock}>
      <ResumeBar href={copy.href} kicker={copy.kicker} title={copy.title} actionLabel={copy.actionLabel} ariaLabel={copy.ariaLabel} />
    </div>
  );
}
