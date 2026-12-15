'use client';

import { useId } from 'react';
import type { ReactNode } from 'react';
import { Button } from '../button/button';
import { Sheet } from '../sheet/sheet';
import styles from './feedback-dialog.module.css';

export function FeedbackDialog({
  open,
  tone,
  title,
  message,
  note,
  actionLabel,
  onAction,
  onDismiss,
  art,
}: {
  open: boolean;
  tone: 'ok' | 'bad';
  title: string;
  message: string;
  note?: string;
  actionLabel: string;
  onAction: () => void;
  onDismiss: () => void;
  art?: ReactNode;
}) {
  const titleId = useId();
  const messageId = useId();
  return (
    <Sheet
      open={open}
      onDismiss={onDismiss}
      labelledBy={titleId}
      describedBy={messageId}
      tone={tone}
      footer={
        <Button variant="primary" size="lg" className={styles.action} onClick={onAction}>
          {actionLabel}
        </Button>
      }
    >
      <div className={styles.row}>
        {art ? (
          <div data-art aria-hidden="true" className={styles.art}>
            {art}
          </div>
        ) : null}
        <div className={styles.text}>
          <h2 id={titleId} className={`${styles.title} ${tone === 'ok' ? styles.titleOk : styles.titleBad}`}>
            {title}
          </h2>
          <p id={messageId} className={styles.message}>
            {message}
          </p>
          {note ? <p className={styles.note}>{note}</p> : null}
        </div>
      </div>
    </Sheet>
  );
}
