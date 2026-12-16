import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { EMPTY_FACTS, accountItem, isCurrent, mainNavItems } from './facts';
import { MainNavList } from './main-nav';
import { FULL_FACTS } from './testing/facts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLElement;
let root: Root;

async function render(facts: typeof FULL_FACTS, pathname: string) {
  await act(async () =>
    root.render(<MainNavList items={mainNavItems(facts)} account={accountItem(facts)} pathname={pathname} />),
  );
}

/** The accessible name the way a screen reader reads it: visible text, the hidden words included, aria-hidden skipped. */
function nameOf(a: Element): string {
  const parts: string[] = [];
  const walk = (node: Node) => {
    if (node instanceof Element && node.getAttribute('aria-hidden') === 'true') return;
    if (node.nodeType === 3) parts.push(node.textContent ?? '');
    node.childNodes.forEach(walk);
  };
  walk(a);
  return parts.join('').replace(/\s+/g, ' ').trim();
}
const links = () => [...container.querySelectorAll('a')];

beforeEach(() => {
  document.documentElement.dataset.theme = 'light';
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.documentElement.removeAttribute('data-theme');
});

test('with full facts the links come in order and name their counts', async () => {
  await render(FULL_FACTS, '/');
  const names = links().map(nameOf);
  expect(names).toEqual([
    'Path',
    'Courses',
    'Review 7 due',
    'Daily quiz',
    'Test yourself',
    'Mock',
    'Progress',
    'Cheat sheet 12 saved',
    'FAQ',
    'Stories',
    'Settings',
    'mhonn account',
  ]);
  expect(links().at(-1)?.getAttribute('href')).toBe('/account');
});

test('a count is visible, aria-hidden, and next to its label', async () => {
  await render(FULL_FACTS, '/');
  const review = links()[2]!;
  expect(review.querySelector('[data-label]')?.textContent).toBe('Review');
  const count = review.querySelector('[data-count]');
  expect(count?.textContent).toBe('7');
  expect(count?.getAttribute('aria-hidden')).toBe('true');
  expect(review.querySelector('.visually-hidden')?.textContent).toBe(' 7 due');
});

test('aria-current is only on the link isCurrent picks', async () => {
  for (const path of ['/', '/review', '/courses/data-structures', '/settings', '/account']) {
    await render(FULL_FACTS, path);
    const expected = links().filter((a) => isCurrent(a.getAttribute('href')!, path));
    const marked = links().filter((a) => a.getAttribute('aria-current') === 'page');
    expect(marked).toEqual(expected);
    expect(marked).toHaveLength(1);
  }
});

test('with no facts there are no counts, and the account link invites a sign in', async () => {
  await render(EMPTY_FACTS, '/');
  expect(container.querySelector('[data-count]')).toBeNull();
  expect(nameOf(links().at(-1)!)).toBe('Sign in to sync');
});

test('the logo is aria-hidden and the toggle sits between the links and the account link', async () => {
  await render(FULL_FACTS, '/');
  const logo = container.querySelector('[data-logo]');
  expect(logo?.getAttribute('aria-hidden')).toBe('true');
  expect(logo?.textContent).toBe('SWEKrunch');
  const button = container.querySelector('button')!;
  const account = links().at(-1)!;
  const lastLink = links().at(-2)!;
  expect(lastLink.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(button.compareDocumentPosition(account) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
