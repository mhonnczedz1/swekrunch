import type { LessonFigures } from '@/content/figures';
import type { ExplainStep, HookStep } from '@/content/schema';
import { LESSON_COPY } from '../copy';
import { StepBody, StepHeading } from './common';

export function HookView({ step, kicker, title, figures }: { step: HookStep; kicker: string; title: string; figures: LessonFigures }) {
  return (
    <>
      <StepHeading kicker={kicker} tone="muted">
        {title}
      </StepHeading>
      <StepBody source={step.body} figures={figures} figure={step.figure} extra={step.figures} />
    </>
  );
}

export function ExplainView({ step, figures }: { step: ExplainStep; figures: LessonFigures }) {
  return (
    <>
      <StepHeading kicker={LESSON_COPY.kickers.explain}>{step.title}</StepHeading>
      <StepBody source={step.body} figures={figures} figure={step.figure} extra={step.figures} />
    </>
  );
}
