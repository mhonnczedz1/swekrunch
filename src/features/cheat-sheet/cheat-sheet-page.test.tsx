import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { CheatSheetCard } from './cheat-sheet-card';
import { CheatSheetPage } from './cheat-sheet-page';
import { joinSaved } from './join';
import { SAMPLE_CATALOG, SAMPLE_RULES, viewOf } from './testing';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const UP_NEXT = { title: 'Collisions and load factor', href: '/learn/c1/u1/l1' };
function mount(saved: string[]) {
  act(() =>
    root.render(
      <CheatSheetPage catalog={SAMPLE_CATALOG} rules={SAMPLE_RULES} saved={viewOf(SAMPLE_RULES, saved)} upNext={UP_NEXT} />,
    ),
  );
}
function type(value: string) {
  const input = container.querySelector('input[type="search"]') as HTMLInputElement;
  act(() => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const items = () => [...container.querySelectorAll('li')];
const visible = () => items().filter((li) => !li.hasAttribute('data-filtered'));
const live = () => container.querySelector('[aria-live="polite"]')!.textContent;

describe('CheatSheetPage', () => {
  test('shows the count, one h3 per unit, the spot label, and From links', () => {
    mount(['r1', 'r2', 'r3']);
    expect(container.querySelector('h1')!.textContent).toBe('Cheat sheet');
    expect(container.textContent).toContain('3 rules saved');
    expect(container.querySelectorAll('h3')).toHaveLength(2);
    expect(container.querySelectorAll('section h2')).toHaveLength(1);
    expect(container.textContent!.match(/How to spot it/g)).toHaveLength(1);
    const links = [...container.querySelectorAll('li a')] as HTMLAnchorElement[];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/learn/c1/u1/l1', '/learn/c1/u1/l1', '/learn/c1/u2/l2']);
    expect(links[0]!.textContent).toContain('From Collisions and load factor');
  });
  test('has no print button', () => {
    mount(['r1']);
    expect(container.querySelector('button')).toBeNull();
  });
  test('typing grow filters, marks, and announces', () => {
    mount(['r1', 'r2', 'r3']);
    type('grow');
    expect(visible()).toHaveLength(1);
    expect(container.querySelector('mark')!.textContent).toBe('Grow');
    expect(live()).toBe('1 rule matches');
    type('o');
    expect(live()).toBe('3 rules match');
  });
  test('no match reads the query, spaces show everything, odd input does not throw', () => {
    mount(['r1', 'r2', 'r3']);
    type('zzz');
    expect(live()).toBe('No rules match "zzz".');
    expect(visible()).toHaveLength(0);
    type('   ');
    expect(visible()).toHaveLength(3);
    expect(container.querySelector('mark')).toBeNull();
    for (const q of ['[', '3/4', 'O(n)', '__proto__']) expect(() => type(q)).not.toThrow();
  });
  test('a saved rule content does not have is left out of the list and the count', () => {
    mount(['r1', 'gone', 'r3']);
    expect(items()).toHaveLength(2);
    expect(container.textContent).toContain('2 rules saved');
  });
  test('one rule reads singular', () => {
    mount(['r1']);
    expect(container.textContent).toContain('1 rule saved');
  });
  test('no saved rules shows the empty state with a link to the up-next lesson', () => {
    mount([]);
    expect(container.textContent).toContain('Rules of thumb you reach in lessons are saved here.');
    const a = container.querySelector('a')!;
    expect(a.getAttribute('href')).toBe(UP_NEXT.href);
    expect(a.textContent).toBe('Start Collisions and load factor');
    expect(container.querySelector('input')).toBeNull();
  });
});

describe('CheatSheetCard', () => {
  test('reads the count and the latest rule', () => {
    const latest = joinSaved(viewOf(SAMPLE_RULES, ['r1']), SAMPLE_RULES)[0]!;
    act(() => root.render(<CheatSheetCard count={12} latest={latest} />));
    expect(container.textContent).toContain('Cheat sheet');
    expect(container.textContent).toContain('12 rules saved. Latest: "More than about 3/4 full? Grow the table."');
  });
  test('shows the empty line when nothing is saved', () => {
    act(() => root.render(<CheatSheetCard count={0} latest={null} />));
    expect(container.textContent).toContain('Rules of thumb you reach in lessons are saved here.');
  });
});
