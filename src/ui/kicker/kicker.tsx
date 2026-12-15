import type { ReactNode } from 'react';
import styles from './kicker.module.css';

export function Kicker({ tone = 'accent', children }: { tone?: 'muted' | 'accent'; children: ReactNode }) {
  return (
    <span data-kicker={tone} className={`${styles.kicker} ${styles[tone]}`}>
      {children}
    </span>
  );
}
