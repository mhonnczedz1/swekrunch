import { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { usePathPopover } from './use-path-popover';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Api = ReturnType<typeof usePathPopover>;
let container: HTMLElement;
let root: Root;
const latest: Api[] = [];
const api = new Proxy({} as Api, { get: (_t, key) => latest[latest.length - 1][key as keyof Api] });
function Probe() {
  const value = usePathPopover();
  useEffect(() => {
    latest.push(value);
  });
  return null;
}
beforeEach(() => {
  latest.length = 0;
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<Probe />));
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const btnA = document.createElement('button');
const btnB = document.createElement('button');

it('opens, toggles closed, switches, and closes on a reason', () => {
  expect(api.open).toBeNull();
  act(() => api.select('a', btnA));
  expect(api.open).toEqual({ lessonId: 'a', anchor: btnA });
  act(() => api.select('a', btnA));
  expect(api.open).toBeNull();
  act(() => api.select('a', btnA));
  act(() => api.select('b', btnB));
  expect(api.open).toEqual({ lessonId: 'b', anchor: btnB });
  act(() => api.close('escape'));
  expect(api.open).toBeNull();
});
