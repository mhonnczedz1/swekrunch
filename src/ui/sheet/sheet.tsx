'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { keyboardInset } from './keyboard-inset';
import styles from './sheet.module.css';

export type SheetTone = 'neutral' | 'ok' | 'bad';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const PRESSABLE = 'button, a[href], [role="button"], summary, input, select, textarea';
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
  const openerRef = useRef<HTMLElement | null>(null);
  const lastPressRef = useRef<HTMLElement | null>(null);
  const needsReturnRef = useRef(false);
  const downOnBackdrop = useRef(false);
  // Latest props for effects that must not re-run when they change.
  const latest = useRef({ initialFocus, returnFocusFallback });
  useEffect(() => {
    latest.current = { initialFocus, returnFocusFallback };
  });

  // Safari does not focus a button on click or tap, so remember the last pressed control ourselves.
  useEffect(() => {
    const record = (e: Event) => {
      if (e.type === 'keydown' && !['Enter', ' '].includes((e as KeyboardEvent).key)) return;
      const t = e.target instanceof Element ? e.target.closest<HTMLElement>(PRESSABLE) : null;
      if (t) lastPressRef.current = t;
    };
    const types = ['pointerdown', 'click', 'keydown'] as const;
    for (const type of types) document.addEventListener(type, record, true);
    return () => {
      for (const type of types) document.removeEventListener(type, record, true);
    };
  }, []);

  // Put focus back on the opener, or on the fallback when the opener is gone.
  const returnFocus = () => {
    if (!needsReturnRef.current) return;
    needsReturnRef.current = false;
    const opener = openerRef.current;
    openerRef.current = null;
    if (opener && opener.isConnected) {
      opener.focus({ preventScroll: true });
      return;
    }
    const fallback = latest.current.returnFocusFallback();
    if (fallback) {
      if (!fallback.hasAttribute('tabindex') && !NATIVELY_FOCUSABLE.has(fallback.tagName)) {
        fallback.setAttribute('tabindex', '-1');
      }
      fallback.focus({ preventScroll: true });
    }
  };

  // Open and close the native dialog, and manage focus on both ends.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      const active = document.activeElement;
      const unfocused = !active || active === document.body || active === document.documentElement;
      openerRef.current = unfocused ? lastPressRef.current : (active as HTMLElement);
      needsReturnRef.current = true;
      dialog.showModal();
      const target =
        latest.current.initialFocus?.current ?? footerRef.current?.querySelector<HTMLElement>(FOCUSABLE) ?? null;
      target?.focus({ preventScroll: true });
    } else if (!open) {
      if (dialog.open) dialog.close();
      returnFocus();
    }
    // returnFocus only touches refs, so it is safe to leave out.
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
        // Ignore the queued event when the dialog is already open again (Strict Mode remount).
        if (dialogRef.current?.open) return;
        if (open) onDismiss();
        else returnFocus();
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
