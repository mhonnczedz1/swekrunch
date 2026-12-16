'use client';

import { useEffect, useRef } from 'react';
import { EMPTY_FACTS, accountItem, mainNavItems, tabItems } from '../facts';
import type { NavFacts } from '../facts';
import { MainNavList } from '../main-nav';
import { PhoneTabList } from '../phone-tabs';
import { FULL_FACTS, LONG_FACTS, MVP_FACTS } from '../testing/facts';
import styles from './nav-lab.module.css';

export type NavLabFacts = 'empty' | 'mvp' | 'full' | 'long';

const FACTS: Record<NavLabFacts, NavFacts> = { empty: EMPTY_FACTS, mvp: MVP_FACTS, full: FULL_FACTS, long: LONG_FACTS };

/** Both navs from fixture facts and a chosen pathname, so tests and the eye can check them. Gallery builds only. */
export function NavLab({ facts, path }: { facts: NavLabFacts; path: string }) {
  const f = FACTS[facts];
  const lab = useRef<HTMLDivElement>(null);
  // Set after hydration, so a test waits for working buttons.
  useEffect(() => {
    if (lab.current) lab.current.dataset.ready = 'true';
  }, []);
  return (
    <div ref={lab} data-nav-lab>
      <nav aria-label="Main demo" className={styles.main}>
        <MainNavList items={mainNavItems(f)} account={accountItem(f)} pathname={path} />
      </nav>
      <nav aria-label="Tabs demo" className={styles.tabs}>
        <PhoneTabList items={tabItems(f)} pathname={path} />
      </nav>
    </div>
  );
}
