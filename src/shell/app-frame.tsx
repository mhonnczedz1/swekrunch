import type { ReactNode } from 'react';
import { EMPTY_FACTS, MORE_ITEMS, ThemeToggle, accountItem, mainNavItems, tabItems, type NavItem } from '@/features/nav';
import styles from './app-frame.module.css';
import { InstallTip } from './install-tip-card';
import { MoreMenu } from './more-menu';
import { NavLink } from './nav-link';
import { UpdateBar } from './update-bar';

/** Left nav, from path-home/popovers-and-navigation. Counts stay hidden until the facts are wired (Task 15). */
const MAIN_ITEMS = mainNavItems(EMPTY_FACTS);
const SIGN_IN = accountItem(EMPTY_FACTS);

/** Phone tabs. The fifth tab is More, a native disclosure in MoreMenu (there is no /more route). */
const TAB_ITEMS = tabItems(EMPTY_FACTS);

function Links({ items }: { items: readonly NavItem[] }) {
  return items.map((item) => (
    <li key={item.href}>
      <NavLink href={item.href}>{item.label}</NavLink>
    </li>
  ));
}

/** Layout only: the 900px breakpoint swaps the Main nav (wide) for the Tabs bar (phone). */
export function AppFrame({ children }: { children: ReactNode }) {
  return (
    <div className={styles.frame}>
      <nav aria-label="Main" className={styles.main}>
        <ul>
          <Links items={MAIN_ITEMS} />
          <li>
            <ThemeToggle />
          </li>
          <Links items={[SIGN_IN]} />
        </ul>
      </nav>
      <main className={styles.content}>
        <InstallTip />
        {children}
      </main>
      <UpdateBar />
      <nav aria-label="Tabs" className={styles.tabs}>
        <ul>
          <Links items={TAB_ITEMS} />
          <li>
            <MoreMenu>
              <ul>
                <Links items={MORE_ITEMS} />
              </ul>
            </MoreMenu>
          </li>
        </ul>
      </nav>
    </div>
  );
}
