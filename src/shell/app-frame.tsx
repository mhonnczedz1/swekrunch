import type { ReactNode } from 'react';
import { MainNav, PhoneTabs } from '@/features/nav';
import styles from './app-frame.module.css';
import { InstallTip } from './install-tip-card';
import { UpdateBar } from './update-bar';

/** Layout only: the 900px breakpoint swaps the Main nav (wide) for the Tabs bar (phone). Their contents live in @/features/nav. */
export function AppFrame({ children }: { children: ReactNode }) {
  return (
    <div className={styles.frame}>
      <nav aria-label="Main" className={styles.main}>
        <MainNav />
      </nav>
      <main className={styles.content}>
        <InstallTip />
        {children}
      </main>
      <UpdateBar />
      <nav aria-label="Tabs" className={styles.tabs}>
        <PhoneTabs />
      </nav>
    </div>
  );
}
