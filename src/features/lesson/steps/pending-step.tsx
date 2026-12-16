import type { ReactNode } from 'react';
import type { LessonFigures } from '@/content/figures';
import type { FigureRef } from '@/content/schema';
import { MdInline } from '@/features/md/md';
import { LESSON_COPY } from '../copy';
import type { PlayerStep } from '../run';
import { StepBody, StepHeading } from './common';

// Check, Again, and Build now have their own views (check-step.tsx, build-step.tsx). Nothing is pending.

export function isPending(kind: PlayerStep['kind']): boolean {
  void kind;
  return false;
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
