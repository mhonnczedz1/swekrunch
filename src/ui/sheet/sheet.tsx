'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { breakpoints } from '../tokens';
import { createPresence, presenceCancel, presenceClose, presenceEnter, presenceReopen } from '../motion/presence';
import { keyboardInset } from './keyboard-inset';
import styles from './sheet.module.css';

export type SheetTone = 'neutral' | 'ok' | 'bad';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const PRESSABLE = 'button, a[href], [role="button"], summary, input, select, textarea';
const NATIVELY_FOCUSABLE = new Set(['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA']);

// The last control pressed, tracked for the whole page from the first import. A sheet mounts only after
// the press that opens it, so a tracker inside the sheet would miss that press.
let lastPressed: HTMLElement | null = null;
if (typeof document !== 'undefined') {
  const record = (e: Event) => {
    if (e.type === 'keydown' && !['Enter', ' '].includes((e as KeyboardEvent).key)) return;
    const t = e.target instanceof Element ? e.target.closest<HTMLElement>(PRESSABLE) : null;
    if (t) lastPressed = t;
  };
  for (const type of ['pointerdown', 'click', 'keydown'] as const) document.addEventListener(type, record, true);
}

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
  const panelRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const needsReturnRef = useRef(false);
  const downOnBackdrop = useRef(false);
  const presence = useRef(createPresence());
  // Latest props for effects that must not re-run when they change.
  const latest = useRef({ initialFocus, returnFocusFallback });
  useEffect(() => {
    latest.current = { initialFocus, returnFocusFallback };
  });

  // Put focus back on the opener, or on the fallback when the opener is gone.
  const returnFocus = () => {
    if (!needsReturnRef.current) return;
    needsReturnRef.current = false;
    const first = openerRef.current;
    openerRef.current = null;
    // Safari leaves focus on the old control, which may have locked by now: use the last pressed one.
    const usable = (el: HTMLElement | null) =>
      el !== null &&
      el.isConnected &&
      !dialogRef.current?.contains(el) &&
      !(el as HTMLButtonElement).disabled &&
      el.getAttribute('aria-disabled') !== 'true';
    const opener = usable(first) ? first : usable(lastPressed) ? lastPressed : null;
    if (opener) {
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

  // Open and close the native dialog with its enter and exit motion, and manage focus on both ends.
  useEffect(() => {
    const dialog = dialogRef.current;
    const panel = panelRef.current;
    if (!dialog || !panel) return;
    const wide = !window.matchMedia(`(width < ${breakpoints.dialog}px)`).matches;
    const finishClose = () => {
      delete dialog.dataset.closing;
      if (dialog.open) dialog.close();
      returnFocus();
    };
    if (open) {
      delete dialog.dataset.closing;
      if (presenceReopen(presence.current)) return;
      if (!dialog.open) {
        const active = document.activeElement;
        const unfocused = !active || active === document.body || active === document.documentElement;
        openerRef.current = unfocused ? lastPressed : (active as HTMLElement);
        needsReturnRef.current = true;
        dialog.showModal();
        const target =
          latest.current.initialFocus?.current ?? footerRef.current?.querySelector<HTMLElement>(FOCUSABLE) ?? null;
        target?.focus({ preventScroll: true });
        if (typeof panel.animate === 'function') presenceEnter(presence.current, panel, wide ? 'dialog-enter' : 'sheet-enter');
      }
    } else if (dialog.open) {
      dialog.dataset.closing = '';
      presenceClose(presence.current, panel, wide ? 'dialog-exit' : 'sheet-exit', finishClose);
    } else {
      returnFocus();
    }
    // returnFocus only touches refs, so it is safe to leave out.
  }, [open]);

  // Close the native dialog if the sheet unmounts while open.
  useEffect(() => {
    const dialog = dialogRef.current;
    const state = presence.current;
    return () => {
      presenceCancel(state);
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
        presenceCancel(presence.current);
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
        ref={panelRef}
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
