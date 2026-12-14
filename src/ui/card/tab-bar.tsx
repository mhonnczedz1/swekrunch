import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import styles from './card.module.css';

export function TabBar({
  items,
  trailing,
}: {
  items: readonly { href: string; label: string; count?: number; current?: boolean }[];
  trailing?: ReactNode;
}) {
  const cells = items.length + (trailing ? 1 : 0);
  return (
    <ul className={styles.tabs} style={{ '--cells': cells } as CSSProperties}>
      {items.map((item) => (
        <li key={item.href} className={styles.cell}>
          <Link href={item.href} aria-current={item.current ? 'page' : undefined}>
            {item.label}
            {item.count ? <span className={styles.count}>{item.count}</span> : null}
          </Link>
        </li>
      ))}
      {trailing ? <li className={styles.cell}>{trailing}</li> : null}
    </ul>
  );
}
