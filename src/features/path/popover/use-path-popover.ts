'use client';
import { useCallback, useState } from 'react';
import type { PopoverCloseReason } from '@/ui';

export interface OpenPopover {
  lessonId: string;
  anchor: HTMLButtonElement;
}

export function usePathPopover(): {
  open: OpenPopover | null;
  select: (lessonId: string, anchor: HTMLButtonElement) => void;
  close: (reason: PopoverCloseReason) => void;
} {
  const [open, setOpen] = useState<OpenPopover | null>(null);
  // Choosing the open lesson again closes it.
  const select = useCallback((lessonId: string, anchor: HTMLButtonElement) => {
    setOpen((cur) => (cur?.lessonId === lessonId ? null : { lessonId, anchor }));
  }, []);
  const close: (reason: PopoverCloseReason) => void = useCallback(() => setOpen(null), []);
  return { open, select, close };
}
