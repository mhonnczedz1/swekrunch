'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPresence, presenceCancel, presenceClose, presenceEnter, presenceReopen } from '../motion/presence';
import { placePopover } from './place';
import styles from './popover.module.css';

/** Why it closed. `anchor` means the anchor left the document while it was open. */
export type PopoverCloseReason = 'escape' | 'outside' | 'scroll' | 'focusout' | 'anchor';

const FOCUSABLE = 'button:not([disabled]), a[href]';
const SCROLL_CLOSE = 40;

export function PopoverTitle({ children }: { children: ReactNode }) {
  return <h3 className={styles.title}>{children}</h3>;
}

export function PopoverBody({ children }: { children: ReactNode }) {
  return <p className={styles.body}>{children}</p>;
}

export function Popover({
  open,
  anchor,
  label,
  onClose,
  scrollContainer,
  children,
}: {
  open: boolean;
  anchor: HTMLElement | null;
  label: string;
  onClose: (reason: PopoverCloseReason) => void;
  scrollContainer?: HTMLElement | null;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);
  const presence = useRef(createPresence());
  const latest = useRef({ onClose, anchor });
  useEffect(() => {
    latest.current = { onClose, anchor };
  });

  // Show and hide in the top layer, place it, and manage focus on both ends.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open) {
      if (anchor && !anchor.isConnected) {
        latest.current.onClose('anchor');
        return;
      }
      const reopened = presenceReopen(presence.current);
      const shown = el.matches(':popover-open');
      if (!shown) el.showPopover();
      place(el, anchor);
      if (!wasOpen.current) {
        wasOpen.current = true;
        (el.querySelector<HTMLElement>(FOCUSABLE) ?? el).focus({ preventScroll: true });
      }
      if (!reopened && !shown && typeof el.animate === 'function') presenceEnter(presence.current, el, 'pop-enter', originOf(el));
    } else if (wasOpen.current) {
      wasOpen.current = false;
      if (el.contains(document.activeElement) && anchor?.isConnected) anchor.focus({ preventScroll: true });
      if (el.matches(':popover-open')) {
        presenceClose(presence.current, el, 'pop-exit', () => {
          if (el.matches(':popover-open')) el.hidePopover();
        }, originOf(el));
      }
    }
  }, [open, anchor]);

  // Hide it if it unmounts while open.
  useEffect(() => {
    const el = ref.current;
    const state = presence.current;
    return () => {
      presenceCancel(state);
      if (el?.matches(':popover-open')) el.hidePopover();
    };
  }, []);

  // Close on Esc, an outside press, a long scroll, or focus moving elsewhere. Re-place on resize and short scrolls.
  useEffect(() => {
    if (!open) return;
    const el = ref.current;
    if (!el) return;
    const scroller = scrollContainer ?? null;
    const position = () => (scroller ? scroller.scrollTop : window.scrollY);
    const start = position();
    const inside = (t: EventTarget | null) =>
      t instanceof Node && (el.contains(t) || (latest.current.anchor?.contains(t) ?? false));
    const close = (reason: PopoverCloseReason) => latest.current.onClose(reason);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close('escape');
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!inside(e.target)) close('outside');
    };
    const onFocusOut = (e: FocusEvent) => {
      if (e.relatedTarget && !inside(e.relatedTarget)) close('focusout');
    };
    const onScroll = () => {
      if (Math.abs(position() - start) > SCROLL_CLOSE) close('scroll');
      else replace();
    };
    const replace = () => {
      const a = latest.current.anchor;
      if (a && !a.isConnected) close('anchor');
      else place(el, a);
    };
    const onResize = replace;

    const scrollTarget: EventTarget = scroller ?? window;
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('focusout', onFocusOut);
    scrollTarget.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('focusout', onFocusOut);
      scrollTarget.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [open, scrollContainer]);

  return (
    <div ref={ref} popover="manual" role="dialog" aria-label={label} tabIndex={-1} className={styles.pop}>
      {children}
    </div>
  );
}

function place(el: HTMLElement, anchor: HTMLElement | null) {
  if (!anchor) return;
  const a = anchor.getBoundingClientRect();
  const r = placePopover({
    anchor: { left: a.left, top: a.top, width: a.width, height: a.height },
    size: { width: el.offsetWidth, height: el.offsetHeight },
    viewport: { width: window.innerWidth, height: window.innerHeight },
  });
  el.style.left = `${r.left}px`;
  el.style.top = `${r.top}px`;
  el.dataset.placement = r.placement;
  el.style.setProperty('--origin-x', `${r.originX}px`);
}

function originOf(el: HTMLElement): string {
  const x = el.style.getPropertyValue('--origin-x') || '0px';
  return `${x} ${el.dataset.placement === 'above' ? '100%' : '0%'}`;
}
