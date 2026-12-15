'use client';

import { useState } from 'react';
import { ProgressBar } from '../progress/progress-bar';
import { StepProgress, type StepState } from '../progress/step-progress';

const LABELS = ['Hook', 'Explain', 'Explain', 'Try', 'Check', 'Explain', 'Try', 'Check', 'Recap'];

const steps = (now: number) =>
  LABELS.map((label, i) => ({
    id: `s${i}`,
    label,
    state: (i < now ? 'done' : i === now ? 'now' : 'todo') as StepState,
  }));

export function ProgressSection() {
  const [last, setLast] = useState<number | null>(null);
  return (
    <div data-last-jump={last ?? ''}>
      <StepProgress steps={steps(3)} label="Lesson progress" onJump={setLast} />
      <p>Card size</p>
      <StepProgress steps={steps(5)} label="Card progress" size="card" />
      <p>Bar, 8 of 14</p>
      <ProgressBar value={8} max={14} label="Path progress" />
    </div>
  );
}
