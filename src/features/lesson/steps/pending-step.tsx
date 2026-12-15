import type { ReactNode } from 'react';
import type { LessonFigures } from '@/content/figures';
import type { FigureRef } from '@/content/schema';
import { MdInline } from '@/features/md/md';
import { LESSON_COPY } from '../copy';
import type { PlayerStep } from '../run';
import { StepBody, StepHeading } from './common';

// TODO(Task 8): replace the 'check' and 'again' placeholders with the Check step and the Again step.
// TODO(Task 9): replace the 'build' placeholder with the Build step.
// TODO(Task 10): replace the 'example' and 'probe' placeholders with the worked example tabs and the Probe.
// Until then these steps show their question and body only, and the footer lets you continue.

export function isPending(kind: PlayerStep['kind']): boolean {
  return kind === 'check' || kind === 'again' || kind === 'build' || kind === 'example' || kind === 'probe';
}

export function PendingView({ ps, figures }: { ps: PlayerStep; figures: LessonFigures }) {
  let title: ReactNode;
  let body = '';
  let figure: FigureRef | undefined;
  if (ps.kind === 'again') {
    title = <MdInline source={ps.question.question} />;
  } else {
    const step = ps.step;
    switch (step.kind) {
      case 'check':
        title = <MdInline source={step.question} />;
        body = step.body;
        figure = step.figure;
        break;
      case 'build':
        title = LESSON_COPY.kickers.build;
        body = step.body;
        figure = step.figure;
        break;
      case 'example':
        title = step.title;
        body = step.body;
        figure = step.figure;
        break;
      case 'probe':
        title = <MdInline source={step.question} />;
        body = step.body;
        figure = step.figure;
        break;
      default:
        return null;
    }
  }
  return (
    <>
      <StepHeading kicker={LESSON_COPY.kickers[ps.kind as 'check' | 'again' | 'build' | 'example' | 'probe']}>{title}</StepHeading>
      <StepBody source={body} figures={figures} figure={figure} />
    </>
  );
}
