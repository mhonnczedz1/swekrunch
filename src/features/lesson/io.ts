'use client';
import { createContext, createElement, useContext, type ReactNode } from 'react';
import { append, getMeta, setMeta, useView } from '@/store';
import type { AppendableType, NewEvent, ViewName, ViewResult } from '@/store';

/** What the lesson player needs from the store. Tests and the lab swap in a memory version. */
export interface LessonIO {
  append<T extends AppendableType>(event: NewEvent<T>): Promise<void>;
  getMeta(key: `ext.${string}`): Promise<string | null>;
  setMeta(key: `ext.${string}`, value: string): Promise<void>;
  useView<K extends ViewName>(name: K): ViewResult<K> | undefined;
}

export const storeIO: LessonIO = {
  async append(event) {
    await append(event);
  },
  getMeta,
  setMeta,
  useView,
};

const LessonIOContext = createContext<LessonIO>(storeIO);

export function LessonIOProvider(props: { io: LessonIO; children?: ReactNode }) {
  return createElement(LessonIOContext.Provider, { value: props.io }, props.children);
}

export function useLessonIO(): LessonIO {
  return useContext(LessonIOContext);
}
