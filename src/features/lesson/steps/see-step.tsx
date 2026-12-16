import type { LessonFigures } from '@/content/figures';
import type { SeeStep } from '@/content/schema';
import { MdInline } from '@/features/md/md';
import { Button } from '@/ui';
import { LESSON_COPY } from '../copy';
import styles from '../player.module.css';
import { StepBody, StepHeading } from './common';

export function SeeView(props: {
  step: SeeStep;
  figures: LessonFigures;
  frame: number;
  onFrame(index: number): void;
}) {
  const { step, figures, frame, onFrame } = props;
  const last = step.frames.length - 1;
  const at = Math.min(Math.max(0, frame), last);
  const current = step.frames[at]!;
  return (
    <>
      <StepHeading kicker={LESSON_COPY.kickers.see}>{step.title}</StepHeading>
      <StepBody source={step.body} figures={figures} figure={step.figure} frameProps={current.props} place="after" />
      <div className={styles.stepper}>
        <Button variant="secondary" aria-label={LESSON_COPY.seePrevName} disabled={at === 0} onClick={() => onFrame(at - 1)}>
          {LESSON_COPY.seePrev}
        </Button>
        <p className={styles.note} aria-live="polite">
          <MdInline source={current.note} />
        </p>
        <Button variant="secondary" aria-label={LESSON_COPY.seeNextName} disabled={at === last} onClick={() => onFrame(at + 1)}>
          {LESSON_COPY.seeNext}
        </Button>
      </div>
    </>
  );
}
