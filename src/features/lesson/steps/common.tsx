import type { ReactNode } from 'react';
import { FigureView } from '@/content/figure-view';
import type { LessonFigures } from '@/content/figures';
import type { FigureRef } from '@/content/schema';
import { MdBody, hasFigureLine } from '@/features/md/md';
import { Kicker } from '@/ui';
import styles from '../player.module.css';

/**
 * The body, with the step's figure placed by the `[[figure]]` line when there is one. With no line,
 * the figure goes under the title (`top`) or after the body (`after`).
 */
export function StepBody(props: {
  source: string;
  figures: LessonFigures;
  figure?: FigureRef;
  extra?: Record<string, FigureRef>;
  frameProps?: Record<string, unknown>;
  place?: 'top' | 'after';
}) {
  const { source, figures, figure, extra, frameProps, place = 'top' } = props;
  const loose = figure !== undefined && !hasFigureLine(source);
  const fig = loose ? (
    <div className={styles.figure}>
      <FigureView figures={figures} figure={figure} frameProps={frameProps} />
    </div>
  ) : null;
  return (
    <>
      {place === 'top' ? fig : null}
      <MdBody source={source} figures={figures} figure={figure} extra={extra} frameProps={frameProps} />
      {place === 'after' ? fig : null}
    </>
  );
}

/** The kicker and the step's `h1`. The player focuses the `h1` on every step change. */
export function StepHeading({ kicker, tone, children }: { kicker?: ReactNode; tone?: 'muted' | 'accent'; children: ReactNode }) {
  return (
    <>
      {kicker ? (
        <div className={styles.kick}>
          <Kicker tone={tone}>{kicker}</Kicker>
        </div>
      ) : null}
      <h1 tabIndex={-1} className={styles.h1}>
        {children}
      </h1>
    </>
  );
}
