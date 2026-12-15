import type { LessonFigures } from '@/content/figures';
import type { WorkshopStep } from '@/content/schema';
import { Card } from '@/ui';
import { LESSON_COPY } from '../copy';
import styles from '../player.module.css';
import { StepBody, StepHeading } from './common';

export function WorkshopView({ step, figures }: { step: WorkshopStep; figures: LessonFigures }) {
  return (
    <>
      <StepHeading kicker={LESSON_COPY.kickers.workshop}>{step.title}</StepHeading>
      <StepBody source={step.body} figures={figures} figure={step.figure} />
      <Card className={styles.workshop}>
        <span className={styles.workshopIcon} aria-hidden="true">
          +
        </span>
        <p className={styles.workshopText}>{LESSON_COPY.workshop}</p>
      </Card>
    </>
  );
}
