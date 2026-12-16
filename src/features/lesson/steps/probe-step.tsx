import type { LessonFigures } from '@/content/figures';
import type { ProbeStep } from '@/content/schema';
import { MdInline } from '@/features/md/md';
import { Button, Card, Kicker } from '@/ui';
import { LESSON_COPY } from '../copy';
import type { ProbeRating } from '../run';
import { StepBody, StepHeading } from './common';
import styles from './example-probe.module.css';
import { fadeInOnMount } from '../lesson-motion';

const RATINGS: readonly ProbeRating[] = ['missed', 'partly', 'nailed'];

/** The footer line for a rating: "nailed" stays out of the review, the others come back. */
export function probeStatus(rating: ProbeRating | undefined): string {
  if (rating === undefined) return '';
  return rating === 'nailed' ? LESSON_COPY.probe.nice : LESSON_COPY.probe.noted;
}

export function ProbeView(props: {
  step: ProbeStep;
  figures: LessonFigures;
  revealed: boolean;
  rating: ProbeRating | undefined;
  onReveal(): void;
  onRate(rating: ProbeRating): void;
}) {
  const { step, figures, revealed, rating, onReveal, onRate } = props;
  return (
    <>
      <StepHeading kicker={LESSON_COPY.kickers.probe}>
        &quot;
        <MdInline source={step.question} />
        &quot;
      </StepHeading>
      <StepBody source={step.body} figures={figures} figure={step.figure} />
      {revealed ? (
        <div ref={fadeInOnMount}>
          <Card className={styles.reveal}>
            <StepBody source={step.answer} figures={figures} figure={step.answerFigure} place="after" />
            <div className={styles.covers}>
              <Kicker tone="muted">{LESSON_COPY.probe.covers}</Kicker>
              <ul className={styles.coversList}>
                {step.points.map((p, i) => (
                  <li key={i}>
                    <MdInline source={p} />
                  </li>
                ))}
              </ul>
            </div>
          </Card>
          <div role="group" aria-labelledby={`${step.id}-rate`} className={styles.rate}>
            <span id={`${step.id}-rate`} className={styles.rateLabel}>
              {LESSON_COPY.probe.rate}
            </span>
            <div className={styles.chips}>
              {RATINGS.map((r) => (
                <Button key={r} variant="secondary" className={styles.chip} aria-pressed={rating === r} onClick={() => onRate(r)}>
                  {rating === r ? (
                    <span className={styles.check} aria-hidden="true">
                      ✓
                    </span>
                  ) : null}
                  {LESSON_COPY.probe.ratings[r]}
                </Button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className={styles.revealBtn}>
          <Button variant="secondary" onClick={onReveal}>
            {LESSON_COPY.probe.reveal}
          </Button>
        </div>
      )}
    </>
  );
}
