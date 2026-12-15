import type { CSSProperties } from 'react';
import styles from './progress.module.css';

export type StepState = 'done' | 'now' | 'todo';

type Step = { id: string; label: string; state: StepState };

type Props = {
  steps: readonly Step[];
  label: string;
  onJump?: (index: number) => void;
  size?: 'header' | 'card';
};

export function StepProgress({ steps, label, onJump, size = 'header' }: Props) {
  const n = steps.length;
  if (n === 0) return null;
  return (
    <ol
      aria-label={label}
      className={`${styles.steps} ${size === 'card' ? styles.card : styles.header}`}
      style={{ '--n': n } as CSSProperties}
    >
      {steps.map((step, i) => {
        const text = `Step ${i + 1} of ${n}, ${step.label}, ${step.state}`;
        const bar = (
          <span
            aria-hidden="true"
            className={`${styles.bar} ${styles[step.state]} ${onJump && step.state === 'todo' ? styles.todoControl : ''}`}
          />
        );
        return (
          <li key={step.id} className={styles.seg} aria-current={!onJump && step.state === 'now' ? 'step' : undefined}>
            {onJump ? (
              <button
                type="button"
                className={styles.hit}
                aria-label={text}
                aria-current={step.state === 'now' ? 'step' : undefined}
                onClick={() => onJump(i)}
              >
                {bar}
              </button>
            ) : (
              <>
                {bar}
                <span className={styles.sr}>{text}</span>
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}
