'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { moreIsCurrent } from '@/features/nav/facts';

/**
 * The phone tabs' More disclosure, a native `<details>` so it works before hydration and from the keyboard.
 * It closes on Escape (focus back on the summary), on a pointerdown outside it, on any link tap inside it
 * (including a link to the current page), and on navigation. The root layout persists across client
 * navigations, so the pathname effect keeps it from staying open over the next page.
 * The document listeners exist only while it is open.
 */
export function MoreMenu({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const details = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (details.current) details.current.open = false;
  }, [pathname]);

  useEffect(() => {
    const el = details.current;
    if (!open || !el) return;
    const close = () => {
      el.open = false;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      close();
      el.querySelector('summary')?.focus();
    };
    const onPointerDown = (e: Event) => {
      if (e.target instanceof Node && !el.contains(e.target)) close();
    };
    const onClick = (e: Event) => {
      if (e.target instanceof Element && e.target.closest('a')) close();
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('click', onClick);
    };
  }, [open]);

  return (
    <details ref={details} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary aria-current={moreIsCurrent(pathname) ? 'true' : undefined}>More</summary>
      {children}
    </details>
  );
}
