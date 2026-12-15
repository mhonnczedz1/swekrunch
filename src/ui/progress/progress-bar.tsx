import type { CSSProperties } from 'react';
import { clampRatio } from './ratio';
import styles from './progress.module.css';

type Props = { value: number; max: number; label: string };

export function ProgressBar({ value, max, label }: Props) {
  const ratio = clampRatio(value, max);
  const width = `${ratio * 100}%`;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={ratio * max}
      aria-label={label}
      className={styles.track}
    >
      <div className={styles.fill} style={{ width } as CSSProperties} />
    </div>
  );
}
