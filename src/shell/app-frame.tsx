import type { ReactNode } from 'react';
import styles from './app-frame.module.css';
import { InstallTip } from './install-tip-card';
import { MoreMenu } from './more-menu';
import { NavLink } from './nav-link';
import { UpdateBar } from './update-bar';

type Item = { href: string; label: string };

/** Left nav, from path-home/popovers-and-navigation. Path home adds counts and the theme toggle. */
const MAIN_ITEMS: Item[] = [
  { href: '/', label: 'Path' },
  { href: '/courses', label: 'Courses' },
  { href: '/review', label: 'Review' },
  { href: '/daily', label: 'Daily quiz' },
  { href: '/test-yourself', label: 'Test yourself' },
  { href: '/mock', label: 'Mock' },
  { href: '/progress', label: 'Progress' },
  { href: '/cheat-sheet', label: 'Cheat sheet' },
  { href: '/faq', label: 'FAQ' },
  { href: '/stories', label: 'Stories' },
  { href: '/settings', label: 'Settings' },
];
const SIGN_IN: Item = { href: '/account', label: 'Sign in to sync' };

/** Phone tabs. The fifth tab is More, a native disclosure in MoreMenu (there is no /more route). */
const TAB_ITEMS: Item[] = [
  { href: '/', label: 'Path' },
  { href: '/courses', label: 'Courses' },
  { href: '/review', label: 'Review' },
  { href: '/mock', label: 'Mock' },
];
const MORE_ITEMS: Item[] = [
  { href: '/test-yourself', label: 'Test yourself' },
  { href: '/progress', label: 'Progress' },
  { href: '/faq', label: 'FAQ' },
  { href: '/cheat-sheet', label: 'Cheat sheet' },
  { href: '/stories', label: 'Stories' },
  { href: '/settings', label: 'Settings' },
  { href: '/account', label: 'Account' },
];

function Links({ items }: { items: Item[] }) {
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
