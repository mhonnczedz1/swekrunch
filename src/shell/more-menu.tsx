'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';

/**
 * The phone tabs' More disclosure. The root layout persists across client navigations, so the list is
 * closed whenever the pathname changes (a link tap, back, or forward). Otherwise it would stay open over the next page.
 */
export function MoreMenu({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const details = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (details.current) details.current.open = false;
  }, [pathname]);

  return (
    <details ref={details}>
      <summary>More</summary>
      {children}
    </details>
  );
}
