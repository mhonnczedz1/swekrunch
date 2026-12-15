'use client';

import { useEffect, useRef } from 'react';
import { HintControl } from '@/ui';
import { inlineText } from '@/features/md/inline-text';
import { requestHint } from './levels';
import type { HintLevel } from './levels';

export const ANSWER_NOTES = {
  puzzle: 'Here is one correct order. Read it through once. This puzzle comes back in your next review.',
  check: 'The right answer is marked. This question comes back in your next review.',
} as const;

/**
 * Controlled: the caller keeps the level, persists it, shows the answer, and logs the reveal.
 * On the move to level 3, `onLevel(3)` runs before `onReveal()`.
 */
export function HintFlow({
  hints,
  level,
  onLevel,
  onReveal,
  answerNote,
  done = false,
}: {
  hints: readonly [string, string];
  level: HintLevel;
  onLevel: (next: HintLevel) => void;
  onReveal: () => void;
  answerNote: string;
  done?: boolean;
}) {
  const revealSent = useRef(false);
  useEffect(() => {
    // Re-arm when the caller reuses this instance and the level drops (a retry, the next question).
    if (level < 3) revealSent.current = false;
  }, [level]);

  function onRequest(next: 1 | 2 | 3) {
    const to = requestHint(level, next);
    if (to === level) return;
    if (to === 3) {
      if (revealSent.current) return;
      revealSent.current = true;
      onLevel(to);
      onReveal();
      return;
    }
    onLevel(to);
  }

  return (
    <HintControl
      hints={[inlineText(hints[0]), inlineText(hints[1])]}
      level={level}
      onRequest={onRequest}
      answerNote={answerNote}
      hidden={done}
    />
  );
}
