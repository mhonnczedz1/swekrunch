'use client';

import { useEffect, useRef } from 'react';
import { Button } from '../button/button';
import { Kicker } from '../kicker/kicker';
import { hintButtonLabel, type HintLevel } from './copy';
import styles from './hint.module.css';

export type { HintLevel } from './copy';

/** If `hidden` is set while the button has focus, focus drops to the body; the caller owns that. */
export function HintControl({
  hints,
  level,
  onRequest,
  answerNote,
  hidden = false,
}: {
  hints: readonly [string, string];
  level: HintLevel;
  onRequest: (next: 1 | 2 | 3) => void;
  answerNote: string;
  hidden?: boolean;
}) {
  const answerRef = useRef<HTMLDivElement>(null);
  const prevLevel = useRef(level);
  useEffect(() => {
    // Focus only on a real transition into level 3, not when mounted at 3.
    if (level === 3 && prevLevel.current !== 3) answerRef.current?.focus();
    prevLevel.current = level;
  }, [level]);

  const label = hintButtonLabel(level);
  return (
    <div>
      <div aria-live="polite" className={styles.cards}>
        {level >= 1 && (
          <div className={styles.card} data-hint-card="1">
            <Kicker tone="accent">Hint 1</Kicker>
            <p className={styles.text}>{hints[0]}</p>
          </div>
        )}
        {level >= 2 && (
          <div className={styles.card} data-hint-card="2">
            <Kicker tone="accent">Hint 2</Kicker>
            <p className={styles.text}>{hints[1]}</p>
          </div>
        )}
        {level >= 3 && (
          <div ref={answerRef} tabIndex={-1} className={styles.card} data-hint-card="answer">
            <Kicker tone="accent">Answer shown</Kicker>
            <p className={styles.text}>{answerNote}</p>
          </div>
        )}
      </div>
      {label !== null && !hidden && (
        <div className={styles.action}>
          <Button variant="secondary" size="md" onClick={() => onRequest((level + 1) as 1 | 2 | 3)}>
            {label}
          </Button>
        </div>
      )}
    </div>
  );
}
