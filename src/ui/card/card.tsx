import type { HTMLAttributes } from 'react';
import styles from './card.module.css';

export function Card({
  tone = 'default',
  as: Tag = 'div',
  className,
  ...rest
}: { tone?: 'default' | 'hot' | 'analogy'; as?: 'div' | 'section' | 'article' | 'aside' } & HTMLAttributes<HTMLElement>) {
  const cls = [styles.card, tone !== 'default' && styles[tone], className].filter(Boolean).join(' ');
  return <Tag data-card={tone} className={cls} {...rest} />;
}
