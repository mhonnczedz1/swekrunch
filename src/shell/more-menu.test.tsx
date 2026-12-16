import { act } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { MoreMenu } from './more-menu';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let pathname = '/';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

let container: HTMLElement;
let root: Root;

function details(): HTMLDetailsElement {
  return container.querySelector('details') as HTMLDetailsElement;
}
function summary(): HTMLElement {
  return container.querySelector('summary') as HTMLElement;
}

/** happy-dom does not fire `toggle` reliably, so dispatch it after changing `open`. */
async function setOpen(open: boolean) {
  await act(async () => {
    details().open = open;
    details().dispatchEvent(new Event('toggle'));
  });
}

beforeEach(async () => {
  pathname = '/';
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root.render(
      <MoreMenu>
        <ul>
          <li>
            <a href="/settings" onClick={(e) => e.preventDefault()}>
              Settings
            </a>
          </li>
        </ul>
      </MoreMenu>,
    ),
  );
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

test('Escape right after the click closes it, before any toggle event or effect', async () => {
  details().open = true; // the native open, with no toggle event dispatched yet
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  summary().dispatchEvent(event);
  expect(details().open).toBe(false);
  expect(document.activeElement).toBe(summary());
  expect(event.defaultPrevented).toBe(true);
});

test('Escape while open closes it and focuses the summary', async () => {
  await setOpen(true);
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  await act(async () => {
    container.querySelector('a')!.dispatchEvent(event);
  });
  expect(details().open).toBe(false);
  expect(document.activeElement).toBe(summary());
  expect(event.defaultPrevented).toBe(true);
});

test('Escape while closed does not move focus', async () => {
  const input = document.createElement('input');
  document.body.append(input);
  input.focus();
  await act(async () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
  expect(document.activeElement).toBe(input);
  input.remove();
});

test('a pointerdown outside closes it, one inside does not', async () => {
  await setOpen(true);
  await act(async () => {
    container.querySelector('a')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  });
  expect(details().open).toBe(true);
  await act(async () => {
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  });
  expect(details().open).toBe(false);
});

test('a click on a link inside closes it with the pathname unchanged', async () => {
  await setOpen(true);
  await act(async () => {
    container.querySelector('a')!.click();
  });
  expect(details().open).toBe(false);
  expect(pathname).toBe('/');
});

test('the summary is current on a More page and not on the path home', async () => {
  expect(summary().getAttribute('aria-current')).toBeNull();
  pathname = '/settings';
  await act(async () =>
    root.render(
      <MoreMenu>
        <ul />
      </MoreMenu>,
    ),
  );
  expect(summary().getAttribute('aria-current')).toBe('true');
});

test('listens only while open', async () => {
  const add = vi.spyOn(document, 'addEventListener');
  const remove = vi.spyOn(document, 'removeEventListener');
  await setOpen(true);
  expect(add.mock.calls.map((c) => c[0])).toContain('pointerdown');
  await setOpen(false);
  expect(remove.mock.calls.map((c) => c[0])).toContain('pointerdown');
  add.mockRestore();
  remove.mockRestore();
});

test('closes when the pathname changes', async () => {
  await setOpen(true);
  expect(details().open).toBe(true);
  pathname = '/settings';
  await act(async () =>
    root.render(
      <MoreMenu>
        <ul />
      </MoreMenu>,
    ),
  );
  expect(details().open).toBe(false);
});

test('Escape and outside pointerdown do nothing after it closes', async () => {
  await setOpen(true);
  await setOpen(false);
  const input = document.createElement('input');
  document.body.append(input);
  input.focus();
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  await act(async () => {
    summary().dispatchEvent(event);
  });
  expect(document.activeElement).toBe(input);
  expect(event.defaultPrevented).toBe(false);
  details().open = true;
  await act(async () => {
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  });
  expect(details().open).toBe(true);
  input.remove();
});

test('a list opened natively before hydration stays open when hydration finishes', async () => {
  const menu = (
    <MoreMenu>
      <ul>
        <li>
          <a href="/settings">Settings</a>
        </li>
      </ul>
    </MoreMenu>
  );
  const host = document.createElement('div');
  document.body.append(host);
  host.innerHTML = renderToString(menu);
  const el = host.querySelector('details') as HTMLDetailsElement;
  el.open = true; // the user pressed Enter on the summary before React hydrated
  let hydrated: Root | undefined;
  await act(async () => {
    hydrated = hydrateRoot(host, menu);
  });
  expect(el.open).toBe(true);
  act(() => hydrated?.unmount());
  host.remove();
});
