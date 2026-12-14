'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { keyboardInset } from './keyboard-inset';
import styles from './sheet.module.css';

export type SheetTone = 'neutral' | 'ok' | 'bad';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const NATIVELY_FOCUSABLE = new Set(['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA']);

function defaultFallback(): HTMLElement | null {
  return document.querySelector<HTMLElement>('main');
}

export function Sheet({
  open,
  onDismiss,
  labelledBy,
  describedBy,
  tone = 'neutral',
  initialFocus,
  returnFocusFallback = defaultFallback,
  footer,
  children,
}: {
  open: boolean;
  onDismiss: () => void;
  labelledBy: string;
  describedBy?: string;
  tone?: SheetTone;
  initialFocus?: RefObject<HTMLElement | null>;
  returnFocusFallback?: () => HTMLElement | null;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<Element | null>(null);
  const downOnBackdrop = useRef(false);
  // Latest props for effects that must not re-run when they change.
  const latest = useRef({ initialFocus, returnFocusFallback });
  useEffect(() => {
    latest.current = { initialFocus, returnFocusFallback };
  });

  // Open and close the native dialog, and manage focus on both ends.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      openerRef.current = document.activeElement;
      dialog.showModal();
      const target =
        latest.current.initialFocus?.current ?? footerRef.current?.querySelector<HTMLElement>(FOCUSABLE) ?? null;
      target?.focus({ preventScroll: true });
    } else if (!open && dialog.open) {
      dialog.close();
      const opener = openerRef.current;
      openerRef.current = null;
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      } else {
        const fallback = latest.current.returnFocusFallback();
        if (fallback) {
          if (!fallback.hasAttribute('tabindex') && !NATIVELY_FOCUSABLE.has(fallback.tagName)) {
            fallback.setAttribute('tabindex', '-1');
          }
          fallback.focus({ preventScroll: true });
        }
      }
    }
  }, [open]);

  // Close the native dialog if the sheet unmounts while open.
  useEffect(() => {
    const dialog = dialogRef.current;
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  // Lock page scroll while open.
  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const previous = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => {
      html.style.overflow = previous;
    };
  }, [open]);

  // Keep the sheet above the on-screen keyboard.
  useEffect(() => {
    if (!open) return;
    const vv = window.visualViewport;
    const dialog = dialogRef.current;
    if (!vv || !dialog) return;
    const update = () => {
      dialog.style.setProperty('--kb-inset', `${keyboardInset(window.innerHeight, vv)}px`);
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      dialog.style.removeProperty('--kb-inset');
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(e) => {
        e.preventDefault();
        onDismiss();
      }}
      onClose={() => {
        // The browser closed it on its own (a second Esc): tell the parent so state stays in step.
        if (open) onDismiss();
      }}
      onPointerDown={(e) => {
        downOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        const tap = downOnBackdrop.current && e.target === e.currentTarget;
        downOnBackdrop.current = false;
        if (tap) onDismiss();
      }}
    >
      <div
        data-sheet-panel
        data-tone={tone}
        className={[styles.panel, tone === 'ok' && styles.ok, tone === 'bad' && styles.bad].filter(Boolean).join(' ')}
      >
        <div data-sheet-body className={styles.body}>
          {children}
        </div>
        {footer ? (
          <div ref={footerRef} data-sheet-footer className={styles.footer}>
            {footer}
          </div>
        ) : null}
      </div>
    </dialog>
  );
}
