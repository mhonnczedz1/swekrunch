import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { tabItems } from './facts';
import { PhoneTabList } from './phone-tabs';
import { FULL_FACTS } from './testing/facts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let pathname = '/';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

let container: HTMLElement;
let root: Root;

async function render(path: string, facts = FULL_FACTS) {
  pathname = path;
  await act(async () => root.render(<PhoneTabList items={tabItems(facts)} pathname={path} />));
}

beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

test('there are 5 cells and the More summary is the fifth', async () => {
  await render('/');
  const cells = [...container.querySelectorAll('ul > li')].filter((li) => li.parentElement === container.querySelector('ul'));
  expect(cells).toHaveLength(5);
  expect(cells[4]!.querySelector('details > summary')?.textContent).toBe('More');
  expect([...container.querySelectorAll(':scope > div > ul > li > a')].map((a) => a.textContent)).toEqual(['Path', 'Courses', 'Review7', 'Mock']);
});

test('Review is current at /review/x and nothing else is', async () => {
  await render('/review/x');
  const current = [...container.querySelectorAll('[aria-current="page"]')];
  expect(current).toHaveLength(1);
  expect(current[0]!.getAttribute('href')).toBe('/review');
});

test('the More list holds the 7 items, and a page in it marks the summary', async () => {
  await render('/settings');
  const list = container.querySelector('details')!;
  expect([...list.querySelectorAll('a')].map((a) => a.textContent)).toEqual([
    'Test yourself',
    'Progress',
    'FAQ',
    'Cheat sheet',
    'Stories',
    'Settings',
    'Account',
  ]);
  expect(list.querySelector('summary')?.getAttribute('aria-current')).toBe('true');
  expect(list.querySelector('a[aria-current="page"]')?.textContent).toBe('Settings');
});
