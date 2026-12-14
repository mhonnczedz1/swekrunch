import type { ButtonHTMLAttributes } from 'react';
import styles from './choice.module.css';

export function Choice({
  selected,
  result,
  className,
  children,
  type = 'button',
  ...rest
}: { selected: boolean; result?: 'right' | 'wrong' } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const classes = [styles.choice, selected && styles.selected, result && styles[result], className]
    .filter(Boolean)
    .join(' ');
  return (
    <button type={type} aria-pressed={selected} className={classes} {...rest}>
      <span className={styles.label}>{children}</span>
      {result && (
        <>
          <span aria-hidden="true" className={styles.glyph}>
            {result === 'right' ? '✓' : '✗'}
          </span>
          <span className="visually-hidden">{result === 'right' ? 'Right answer' : 'Your answer, not right'}</span>
        </>
      )}
    </button>
  );
}
