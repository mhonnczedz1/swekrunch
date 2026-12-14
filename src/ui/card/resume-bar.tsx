import Link from 'next/link';
import { Kicker } from '../kicker/kicker';
import styles from './card.module.css';

export function ResumeBar({
  href,
  kicker,
  title,
  actionLabel = 'Go',
  ariaLabel,
}: {
  href: string;
  kicker: string;
  title: string;
  actionLabel?: string;
  /** Replaces the visible text as the link's accessible name (WCAG 2.5.3), so include the visible words and the action. */
  ariaLabel: string;
}) {
  return (
    <Link href={href} aria-label={ariaLabel} className={styles.resume}>
      <span className={styles.resumeText}>
        <Kicker>{kicker}</Kicker>
        <span data-resume-title className={styles.resumeTitle}>
          {title}
        </span>
      </span>
      <span aria-hidden="true" className={styles.resumeAction}>
        {actionLabel}
      </span>
    </Link>
  );
}
