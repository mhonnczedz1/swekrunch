'use client';

import { useEffect, useRef } from 'react';
import { COLOR_TOKENS } from '../tokens';

/** One swatch per color token, with its name and the value it resolves to in the current theme. */
export function TokensSection() {
  const root = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = root.current;
    if (!list) return;
    const fill = () => {
      const style = getComputedStyle(document.documentElement);
      for (const el of list.querySelectorAll<HTMLElement>('[data-token]')) {
        const out = el.querySelector('[data-value]');
        if (out) out.textContent = style.getPropertyValue(el.dataset.token ?? '').trim();
      }
    };
    fill();
    const observer = new MutationObserver(fill);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  return (
    <ul ref={root} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
      {COLOR_TOKENS.map((name) => (
        <li key={name} data-token={name} style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <span
            aria-hidden="true"
            style={{
              flex: 'none',
              width: 32,
              height: 32,
              border: '1px solid var(--line-control)',
              borderRadius: 6,
              background: `var(${name})`,
            }}
          />
          <code style={{ fontSize: '0.75rem', overflowWrap: 'anywhere' }}>
            {name} <span data-value />
          </code>
        </li>
      ))}
    </ul>
  );
}
