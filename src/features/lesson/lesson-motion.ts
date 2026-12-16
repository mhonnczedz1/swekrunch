'use client';
import { useLayoutEffect, useRef } from 'react';
import { playMotion } from '@/ui';
import type { MotionName } from '@/ui';

/** playMotion, but a no-op where there is no Web Animations (old engines, some test DOMs). */
export function play(el: Element | null | undefined, name: MotionName, opts?: { origin?: string; delay?: number }) {
  if (!el || typeof el.animate !== 'function') return;
  playMotion(el, name, opts);
}

/**
 * Plays `fade-in` (quick) on the element each time `key` changes, but not on the first mount.
 * Nothing moves: Next is pressed over and over.
 */
export function useFadeOnChange<T extends HTMLElement>(key: string | null) {
  const ref = useRef<T>(null);
  const last = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (key === null) return;
    if (last.current !== null && last.current !== key) play(ref.current, 'fade-in');
    last.current = key;
  }, [key]);
  return ref;
}

/** A stable callback ref: plays `fade-in` once when the element mounts. */
export function fadeInOnMount(el: HTMLElement | null) {
  if (el) play(el, 'fade-in');
}

/** The approved floor stagger (12-motion.html, design-system record). There is no stagger token in src/ui yet. */
export const FLOOR_STAGGER = 150;
/** How far a rising floor travels, in svg units: the `rise` preset's 16px. */
export const RISE_DISTANCE = 16;
