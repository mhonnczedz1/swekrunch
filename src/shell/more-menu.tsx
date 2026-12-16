'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { moreIsCurrent } from '@/features/nav/facts';

/**
 * The phone tabs' More disclosure, a native `<details>` so it works before hydration and from the keyboard.
 * It closes on Escape pressed inside it (focus back on the summary), on a pointerdown outside it, on any link tap inside it
 * (including a link to the current page), and on navigation. The root layout persists across client
 * navigations, so the pathname effect keeps it from staying open over the next page.
 * The document pointerdown listener exists only while it is open.
 */
export function MoreMenu({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const details = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);

  // Close only when the page changes. The effect also runs once on mount, and a list the user already opened
  // before hydration finished (it is a native <details>) must stay open.
  const shownFor = useRef(pathname);
  useEffect(() => {
    if (shownFor.current === pathname) return;
    shownFor.current = pathname;
    if (details.current) details.current.open = false;
  }, [pathname]);

  useEffect(() => {
    const el = details.current;
    if (!open || !el) return;
    const close = () => {
      el.open = false;
      setOpen(false);
    };
    const onPointerDown = (e: Event) => {
      if (e.target instanceof Node && !el.contains(e.target)) close();
    };
    const onClick = (e: Event) => {
      if (e.target instanceof Element && e.target.closest('a')) close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('click', onClick);
    };
  }, [open]);

  return (
    <details
      ref={details}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      onKeyDown={(e) => {
        // Not gated on React state: the click opens the details natively, and Escape may follow before any effect runs.
        if (e.key !== 'Escape' || !e.currentTarget.open) return;
        e.preventDefault();
        e.currentTarget.open = false;
        e.currentTarget.querySelector('summary')?.focus();
      }}
    >
      <summary aria-current={moreIsCurrent(pathname) ? 'true' : undefined}>More</summary>
      {children}
    </details>
  );
}
