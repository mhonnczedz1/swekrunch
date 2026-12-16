'use client';

import { usePathname } from 'next/navigation';
import { MoreMenu } from '@/shell/more-menu';
import { NavLink } from '@/shell/nav-link';
import { TabBar } from '@/ui';
import { MORE_ITEMS, isCurrent, tabItems, type NavItem } from './facts';
import styles from './phone-tabs.module.css';
import { useNavFacts } from './use-nav-facts';

/** The contents of the frame's `<nav aria-label="Tabs">`: the four tabs, then More as the fifth cell. */
export function PhoneTabList({ items, pathname }: { items: readonly NavItem[]; pathname: string }) {
  return (
    <div className={styles.bar}>
      <TabBar
        items={items.map((item) => ({ ...item, current: isCurrent(item.href, pathname) }))}
        trailing={
          <MoreMenu>
            <ul className={styles.more}>
              {MORE_ITEMS.map((item) => (
                <li key={item.href}>
                  <NavLink href={item.href}>{item.label}</NavLink>
                </li>
              ))}
            </ul>
          </MoreMenu>
        }
      />
    </div>
  );
}

export function PhoneTabs() {
  return <PhoneTabList items={tabItems(useNavFacts())} pathname={usePathname()} />;
}
