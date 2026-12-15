'use client';

import { useId, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { nextTabIndex } from './keys';
import styles from './tabs.module.css';

type TabsProps<T extends string> = {
  /** The tablist's accessible name, e.g. "Example language". */
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  /** Not called when the current tab is chosen again. */
  onChange: (value: T) => void;
  /** The panel for `value`. */
  children: ReactNode;
};

/** Controlled tabs with automatic activation. Keeps no state and never touches storage. */
export function Tabs<T extends string>({ label, options, value, onChange, children }: TabsProps<T>) {
  const uid = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tabId = (v: string) => `${uid}-tab-${v}`;
  const panelId = `${uid}-panel`;

  const choose = (next: T) => {
    if (next !== value) onChange(next);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const dir = getComputedStyle(e.currentTarget.parentElement ?? e.currentTarget).direction === 'rtl' ? 'rtl' : 'ltr';
    const to = nextTabIndex(e.key, index, options.length, dir, e);
    if (to === null) return;
    e.preventDefault();
    tabRefs.current[to]?.focus();
    choose(options[to].value);
  };

  return (
    <div className={styles.tabs}>
      <div role="tablist" aria-label={label} className={styles.list}>
        {options.map((o, i) => {
          const selected = o.value === value;
          return (
            <button
              key={o.value}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={tabId(o.value)}
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              className={selected ? `${styles.tab} ${styles.selected}` : styles.tab}
              onClick={() => choose(o.value)}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={panelId} aria-labelledby={tabId(value)} tabIndex={0} className={styles.panel}>
        {children}
      </div>
    </div>
  );
}
