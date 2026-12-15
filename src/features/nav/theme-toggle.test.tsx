import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { THEME_COLOR_DARK, THEME_KEY } from '@/shell/theme';
import { ThemeToggle, nextTheme } from './theme-toggle';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLElement;
let root: Root;

async function render(compact?: boolean) {
  await act(async () => root.render(<ThemeToggle compact={compact} />));
}
const button = () => container.querySelector('button') as HTMLButtonElement;

beforeEach(() => {
  document.documentElement.dataset.theme = 'light';
  document.head.querySelector('meta[name="theme-color"]')?.remove();
  localStorage.clear();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  vi.restoreAllMocks();
  act(() => root.unmount());
  container.remove();
  document.documentElement.removeAttribute('data-theme');
});

test('nextTheme switches to the other theme', () => {
  expect(nextTheme('light')).toBe('dark');
  expect(nextTheme('dark')).toBe('light');
});

test('names the theme it switches to', async () => {
  await render();
  expect(button().type).toBe('button');
  expect(button().textContent).toBe('Dark mode');
  await act(async () => {
    document.documentElement.dataset.theme = 'dark';
  });
  expect(button().textContent).toBe('Light mode');
});

test('compact drops the word mode', async () => {
  await render(true);
  expect(button().textContent).toBe('Dark');
  await act(async () => {
    document.documentElement.dataset.theme = 'dark';
  });
  expect(button().textContent).toBe('Light');
});

test('a click stores the choice, sets data-theme, and updates the theme-color meta', async () => {
  await render();
  await act(async () => button().click());
  expect(localStorage.getItem(THEME_KEY)).toBe('dark');
  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(document.head.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(THEME_COLOR_DARK);
});

test('still switches when storage throws', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  await render();
  await act(async () => button().click());
  expect(document.documentElement.dataset.theme).toBe('dark');
});
