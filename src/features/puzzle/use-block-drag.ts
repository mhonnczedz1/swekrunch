'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { dropIndex, edgeScroll, isOverAnswer, passedThreshold } from './drag';

export interface DragView {
  id: string;
  /** Where the placeholder sits among the answer blocks without the dragged one, or null when not over the answer. */
  placeholder: number | null;
  /** `x` and `y` are the ghost's top-left in viewport pixels. */
  ghost: { x: number; y: number; width: number; height: number };
}

export interface SettleView {
  id: string;
  ghost: DragView['ghost'];
}

export interface BlockDragOptions {
  answerRef: RefObject<HTMLElement | null>;
  placed: readonly string[];
  locked: boolean;
  /** BlockPuzzle turns this into moveTo or removeId and announces it. */
  onDrop(id: string, target: number | 'bank'): void;
  onTap(id: string): void;
}

interface Session {
  id: string;
  pointerId: number;
  x0: number;
  y0: number;
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  moved: boolean;
}

/** How long after a pointer gesture the browser's follow-up click is ignored (the gesture already acted). */
const CLICK_SWALLOW_MS = 500;

/**
 * Pointer and touch drag for the blocks. The source block stays in the DOM (BlockPuzzle hides or dims it),
 * so pointer capture is never lost to a re-render. Everything the page sees move uses transforms.
 */
export function useBlockDrag(opts: BlockDragOptions): {
  /** Set after a drop (motion allowed): the ghost's last box, so BlockPuzzle can snap it to the slot. */
  settle: SettleView | null;
  clearSettle(): void;
  onPointerDown(e: ReactPointerEvent<HTMLElement>, id: string): void;
  /** True once after a pointer gesture, so the click that follows it does not act twice. */
  consumeClick(): boolean;
  drag: DragView | null;
} {
  const [drag, setDrag] = useState<DragView | null>(null);
  const [settle, setSettle] = useState<SettleView | null>(null);
  const clearSettle = useCallback(() => setSettle(null), []);
  const optsRef = useRef(opts);
  useEffect(() => {
    optsRef.current = opts;
  });
  const session = useRef<Session | null>(null);
  const teardown = useRef<(() => void) | null>(null);
  const swallowUntil = useRef(0);

  const placeholderAt = useCallback((s: Session): number | null => {
    const el = optsRef.current.answerRef.current;
    if (!el) return null;
    if (!isOverAnswer({ x: s.x, y: s.y }, el.getBoundingClientRect())) return null;
    // Measure where the blocks sit in the layout, not where a slide animation currently shows them.
    const rects = [...el.querySelectorAll<HTMLElement>('[data-block-id]:not([data-source])')].map((b) => {
      const r = b.getBoundingClientRect();
      const slot = b.closest('li');
      const dy = slot ? new DOMMatrixReadOnly(getComputedStyle(slot).transform).m42 : 0;
      return { top: r.top - dy, bottom: r.bottom - dy, left: r.left, right: r.right, width: r.width, height: r.height } as DOMRect;
    });
    return dropIndex(s.y, rects);
  }, []);

  const view = useCallback(
    (s: Session): DragView => ({
      id: s.id,
      placeholder: placeholderAt(s),
      ghost: { x: s.x - s.offsetX, y: s.y - s.offsetY, width: s.width, height: s.height },
    }),
    [placeholderAt],
  );

  const end = useCallback(() => {
    teardown.current?.();
    teardown.current = null;
    session.current = null;
    setDrag(null);
  }, []);

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLElement>, id: string) => {
      const o = optsRef.current;
      if (o.locked || session.current || e.button !== 0 || !e.isPrimary) return;
      e.preventDefault();
      setSettle(null);
      swallowUntil.current = 0;
      const el = e.currentTarget;
      el.setPointerCapture?.(e.pointerId);
      const rect = el.getBoundingClientRect();
      const s: Session = {
        id,
        pointerId: e.pointerId,
        x0: e.clientX,
        y0: e.clientY,
        x: e.clientX,
        y: e.clientY,
        offsetX: e.clientX - rect.left,
        offsetY: e.clientY - rect.top,
        width: rect.width,
        height: rect.height,
        moved: false,
      };
      session.current = s;

      let frame = 0;
      const tick = () => {
        const cur = session.current;
        if (!cur || !cur.moved) return;
        const step = edgeScroll(cur.y, window.innerHeight);
        if (step !== 0) {
          window.scrollBy(0, step);
          const next = view(cur);
          setDrag((prev) => (prev && prev.placeholder === next.placeholder ? prev : next));
        }
        frame = requestAnimationFrame(tick);
      };

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== s.pointerId) return;
        s.x = ev.clientX;
        s.y = ev.clientY;
        if (!s.moved) {
          if (!passedThreshold(s.x - s.x0, s.y - s.y0)) return;
          s.moved = true;
          frame = requestAnimationFrame(tick);
        }
        setDrag(view(s));
      };
      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId !== s.pointerId) return;
        s.x = ev.clientX;
        s.y = ev.clientY;
        const target = s.moved ? (placeholderAt(s) ?? 'bank') : null;
        swallowUntil.current = performance.now() + CLICK_SWALLOW_MS;
        const last = view(s).ghost;
        end();
        if (!s.moved) optsRef.current.onTap(s.id);
        else {
          optsRef.current.onDrop(s.id, target ?? 'bank');
          setSettle({ id: s.id, ghost: last });
        }
      };
      const onCancel = (ev: PointerEvent) => {
        if (ev.pointerId !== s.pointerId) return;
        end();
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      window.addEventListener('lostpointercapture', onCancel);
      teardown.current = () => {
        cancelAnimationFrame(frame);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        window.removeEventListener('lostpointercapture', onCancel);
        if (el.hasPointerCapture?.(s.pointerId)) el.releasePointerCapture(s.pointerId);
      };
    },
    [end, placeholderAt, view],
  );

  // A lock ends any drag. Leaving the page ends it too.
  useEffect(() => {
    if (opts.locked && session.current) end();
  }, [opts.locked, end]);
  useEffect(() => () => teardown.current?.(), []);

  const consumeClick = useCallback(() => {
    if (performance.now() < swallowUntil.current) {
      swallowUntil.current = 0;
      return true;
    }
    return false;
  }, []);

  return { onPointerDown, consumeClick, drag, settle, clearSettle };
}
