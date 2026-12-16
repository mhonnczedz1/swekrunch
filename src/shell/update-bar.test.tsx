import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const applyUpdate = vi.fn();
let updateWaiting = true;
let pathname = '/';

vi.mock('./sw-register', () => ({
  useServiceWorker: () => ({ ready: true, updateWaiting, applyUpdate }),
}));
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

import { UpdateBar, isFocusedRoute } from './update-bar';

let container: HTMLElement;
let root: Root;

beforeEach(() => {
  applyUpdate.mockClear();
  updateWaiting = true;
  pathname = '/';
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function render() {
  act(() => root.render(<UpdateBar />));
}

test('shows "Update ready" and a Reload button when an update is waiting', () => {
  render();
  expect(container.textContent).toContain('Update ready');
  expect(container.querySelector('button')?.textContent).toBe('Reload');
});

test('renders nothing when no update is waiting', () => {
  updateWaiting = false;
  render();
  expect(container.innerHTML).toBe('');
});

test('renders nothing on a lesson', () => {
  pathname = '/learn/a/b/c';
  render();
  expect(container.innerHTML).toBe('');
});

test.each(['/learn/a/b/c', '/review', '/daily', '/test-yourself', '/diagnostic/a/b', '/mock/x', '/mock/x/y'])(
  'is hidden on %s',
  (p) => {
    expect(isFocusedRoute(p)).toBe(true);
  },
);

test.each(['/', '/courses', '/mock', '/reviews', '/faq', '/settings'])('is allowed on %s', (p) => {
  expect(isFocusedRoute(p)).toBe(false);
});

test('Reload calls applyUpdate once', () => {
  render();
  act(() => container.querySelector('button')!.click());
  expect(applyUpdate).toHaveBeenCalledTimes(1);
});
