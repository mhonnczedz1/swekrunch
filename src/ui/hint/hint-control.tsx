'use client';

import { useEffect, useRef } from 'react';
import { Button } from '../button/button';
import { Kicker } from '../kicker/kicker';
import { hintButtonLabel, type HintLevel } from './copy';
import styles from './hint.module.css';

export type { HintLevel } from './copy';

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
  useEffect(() => {
    if (level === 3) answerRef.current?.focus();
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
