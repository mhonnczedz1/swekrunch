'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { accountItem, isCurrent, mainNavItems, type NavItem } from './facts';
import styles from './main-nav.module.css';
import { ThemeToggle } from './theme-toggle';
import { useNavFacts } from './use-nav-facts';

function NavEntry({ item, pathname, quiet }: { item: NavItem; pathname: string; quiet?: boolean }) {
  const hidden = [item.count, item.hint].filter((x) => x !== undefined).join(' ');
  return (
    <Link
      href={item.href}
      aria-current={isCurrent(item.href, pathname) ? 'page' : undefined}
      className={quiet ? `${styles.link} ${styles.account}` : styles.link}
    >
      <span data-label>{item.label}</span>
      {item.count ? (
        <span data-count aria-hidden="true" className={styles.count}>
          {item.count}
        </span>
      ) : null}
      {hidden ? <span className="visually-hidden"> {hidden}</span> : null}
    </Link>
  );
}

/** The contents of the frame's `<nav aria-label="Main">`: logo, links, the theme toggle, then the quiet account link. */
export function MainNavList({
  items,
  account,
  pathname,
}: {
  items: readonly NavItem[];
  account: NavItem;
  pathname: string;
}) {
  return (
    <>
      <div data-logo aria-hidden="true" className={styles.logo}>
        SWE<em>Krunch</em>
      </div>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.href}>
            <NavEntry item={item} pathname={pathname} />
          </li>
        ))}
      </ul>
      <div className={styles.spacer} />
      <ThemeToggle />
      <NavEntry item={account} pathname={pathname} quiet />
    </>
  );
}

export function MainNav() {
  const facts = useNavFacts();
  return <MainNavList items={mainNavItems(facts)} account={accountItem(facts)} pathname={usePathname()} />;
}
