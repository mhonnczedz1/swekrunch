import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useDocumentTheme } from './use-document-theme';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Consumer() {
  return <p data-testid="theme">{useDocumentTheme()}</p>;
}

let container: HTMLElement;
let root: Root;

beforeEach(() => {
  document.documentElement.removeAttribute('data-theme');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  vi.restoreAllMocks();
  act(() => root.unmount());
  container.remove();
});

test('renders light on the server', () => {
  document.documentElement.dataset.theme = 'dark';
  expect(renderToString(<Consumer />)).toContain('light');
  expect(renderToString(<Consumer />)).not.toContain('dark');
});

test('reads the current data-theme on the client', async () => {
  document.documentElement.dataset.theme = 'dark';
  await act(async () => root.render(<Consumer />));
  expect(container.textContent).toBe('dark');
});

test('defaults to light when data-theme is not set', async () => {
  await act(async () => root.render(<Consumer />));
  expect(container.textContent).toBe('light');
});

test('re-renders when html[data-theme] changes', async () => {
  await act(async () => root.render(<Consumer />));
  expect(container.textContent).toBe('light');

  await act(async () => {
    document.documentElement.dataset.theme = 'dark';
  });
  expect(container.textContent).toBe('dark');

  await act(async () => {
    document.documentElement.dataset.theme = 'light';
  });
  expect(container.textContent).toBe('light');
});

test('disconnects its observer on unmount', async () => {
  const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect');
  await act(async () => root.render(<Consumer />));
  expect(disconnect).not.toHaveBeenCalled();

  await act(async () => root.render(null));
  expect(disconnect).toHaveBeenCalledTimes(1);
});
