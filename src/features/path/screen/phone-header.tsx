'use client';

import type { ReactElement } from 'react';
import type { DailyFact } from '@/features/nav/facts';
import { ThemeToggle } from '@/features/nav/theme-toggle';
import styles from './screen.module.css';

export interface PhoneHeaderProps {
  /** Null until the streak feature (Milestone 2) fills it: nothing is drawn. */
  streak: number | null;
  /** Kept for the daily card (Milestone 2). Not drawn yet. */
  daily: DailyFact | null;
  /** The logo is the page's one h1. */
  heading?: boolean;
}

/** The sticky logo row on phones. At 900px and wider only the h1 stays, visually hidden (the nav shows the logo). */
export function PhoneHeader({ streak, heading = false }: PhoneHeaderProps): ReactElement {
  const Logo = heading ? 'h1' : 'p';
  return (
    <header className={styles.header}>
      <div className={styles.row}>
        <Logo className={styles.logo}>
          SWE<em>Krunch</em>
        </Logo>
        <div className={styles.right}>
          {streak !== null && (
            <p data-streak className={styles.streak}>
              <span className="visually-hidden">Streak: </span>
              <b>{streak}</b> days
            </p>
          )}
          <ThemeToggle compact />
        </div>
      </div>
    </header>
  );
}
