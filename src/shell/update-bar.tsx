'use client';

import { usePathname } from 'next/navigation';
import { Button } from '@/ui';
import styles from './update-bar.module.css';
import { useServiceWorker } from './sw-register';

const FOCUSED = [/^\/learn(\/|$)/, /^\/review(\/|$)/, /^\/daily(\/|$)/, /^\/test-yourself(\/|$)/, /^\/diagnostic(\/|$)/, /^\/mock\/.+/];

/** Screens where the learner is mid-task: the bar waits until they leave. */
export function isFocusedRoute(pathname: string): boolean {
  return FOCUSED.some((re) => re.test(pathname));
}

/** A quiet bar above the tabs when a newer build is installed and waiting. */
export function UpdateBar() {
  const { updateWaiting, applyUpdate } = useServiceWorker();
  const pathname = usePathname();
  if (!updateWaiting || isFocusedRoute(pathname)) return null;
  return (
    <div role="status" className={styles.bar}>
      <span>Update ready</span>
      <Button variant="secondary" onClick={applyUpdate}>
        Reload
      </Button>
    </div>
  );
}
