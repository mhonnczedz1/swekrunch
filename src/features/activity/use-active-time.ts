'use client';
import { useEffect } from 'react';
import { useLessonIO } from '@/features/lesson/io';
import type { LessonIO } from '@/features/lesson/io';
import { createActiveTimer } from './active-timer';

const INPUTS = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;

/** Appends `active` events for time spent on an item: visible, with recent input. */
export function useActiveTime(
  where: 'lesson' | 'review' | 'quiz' | 'mock' | 'stories',
  itemId: string,
  append?: LessonIO['append'],
): void {
  const io = useLessonIO();
  const sink = append ?? io.append;
  useEffect(() => {
    const timer = createActiveTimer({
      now: () => Date.now(),
      emit: (seconds) => {
        void Promise.resolve(sink({ type: 'active', payload: { where, itemId, seconds } })).catch(() => undefined);
      },
    });
    timer.setVisible(document.visibilityState !== 'hidden');
    timer.input();
    const onInput = () => timer.input();
    const onVisibility = () => timer.setVisible(document.visibilityState !== 'hidden');
    const onHide = () => timer.flush();
    for (const e of INPUTS) window.addEventListener(e, onInput, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onHide);
    const id = window.setInterval(() => timer.tick(), 1000);
    return () => {
      window.clearInterval(id);
      for (const e of INPUTS) window.removeEventListener(e, onInput);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onHide);
      timer.flush();
    };
  }, [where, itemId, sink]);
}
