import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BlockPuzzle } from './block-puzzle';
import type { PuzzleMarks } from './block-puzzle';
import { REFERENCE_PUZZLE } from './testing/reference-puzzle';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLElement;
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

function render(opts: { placed?: string[]; marks?: PuzzleMarks; locked?: boolean } = {}) {
  const onChange = vi.fn();
  act(() =>
    root.render(
      <BlockPuzzle
        puzzle={REFERENCE_PUZZLE}
        placed={opts.placed ?? []}
        onChange={onChange}
        marks={opts.marks ?? { kind: 'none' }}
        locked={opts.locked ?? false}
      />,
    ),
  );
  return onChange;
}

const block = (id: string) => container.querySelector<HTMLButtonElement>(`[data-block-id="${id}"]`)!;
const live = () => container.querySelector('[aria-live="assertive"]')!.textContent;
const click = (el: HTMLElement, detail = 1) =>
  act(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
  });
const key = (el: HTMLElement, k: string) =>
  act(() => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  });
const focusBlock = (id: string) => act(() => block(id).focus());

describe('BlockPuzzle', () => {
  test('empty: eight bank buttons in authored order and both empty lines', () => {
    render();
    const bank = container.querySelector('ul[aria-label="Blocks"]')!;
    const buttons = [...bank.querySelectorAll<HTMLButtonElement>('button')];
    expect(buttons.map((b) => b.dataset.blockId)).toEqual(['e', 'x', 'c', 'g', 'a', 'f', 'd', 'b']);
    expect(buttons[0].getAttribute('aria-label')).toBe('Add: append (key, value) to bucket');
    const answer = container.querySelector('ol[aria-label="Your answer"]')!;
    expect(answer.textContent).toContain('Drag blocks here, or tap one to add it.');
    expect(answer.textContent).toContain('With a keyboard, press Enter on a block');
    expect(container.querySelector('[data-kw]')!.textContent).toBe('append');
  });

  test('a click with detail 1 adds the block and announces it', () => {
    const onChange = render();
    click(block('a'));
    expect(onChange).toHaveBeenCalledWith(['a']);
    expect(live()).toBe('Added set i = hash(key) mod size(buckets), position 1 of 1.');
  });

  test('answer blocks are labelled, indented, and gripped', () => {
    render({ placed: ['c', 'd'] });
    const d = block('d');
    expect(d.getAttribute('aria-label')).toBe(
      'Placed, 2 of 2: if entry.key == key: set entry.value = value, return',
    );
    expect(d.style.getPropertyValue('--indent')).toBe('1');
    expect(d.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  test('a click on an answer block removes it', () => {
    const onChange = render({ placed: ['a', 'b'] });
    click(block('a'));
    expect(onChange).toHaveBeenCalledWith(['b']);
    expect(live()).toBe('Removed set i = hash(key) mod size(buckets) from your answer.');
  });

  test('keyboard move: Enter, ArrowUp, Enter reorders once, with no click handling', () => {
    const onChange = render({ placed: ['a', 'b', 'c'] });
    focusBlock('b');
    key(block('b'), 'Enter');
    expect(block('b').hasAttribute('data-carrying')).toBe(true);
    key(block('b'), 'ArrowUp');
    key(block('b'), 'Enter');
    click(block('b'), 0);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(['b', 'a', 'c']);
  });

  test('Escape cancels and announces', () => {
    const onChange = render({ placed: ['a', 'b', 'c'] });
    focusBlock('b');
    key(block('b'), 'Enter');
    key(block('b'), 'ArrowUp');
    key(block('b'), 'Escape');
    expect(onChange).not.toHaveBeenCalled();
    expect(live()).toBe('Cancelled. set bucket = buckets[i] is back where it was.');
    expect(block('b').hasAttribute('data-carrying')).toBe(false);
  });

  test('moving focus away cancels the carry', () => {
    const onChange = render({ placed: ['a', 'b', 'c'] });
    focusBlock('b');
    key(block('b'), 'Enter');
    focusBlock('a');
    expect(onChange).not.toHaveBeenCalled();
    expect(live()).toBe('Cancelled. set bucket = buckets[i] is back where it was.');
  });

  test('the carried block keeps focus while it moves', () => {
    render({ placed: ['a', 'b', 'c'] });
    focusBlock('b');
    key(block('b'), 'Enter');
    key(block('b'), 'ArrowDown');
    expect(document.activeElement).toBe(block('b'));
    expect(container.querySelector('ol')!.querySelectorAll('button')[2]).toBe(block('b'));
  });

  test('carrying the last block down past the end takes it out', () => {
    const onChange = render({ placed: ['a', 'b', 'c'] });
    focusBlock('c');
    key(block('c'), 'Enter');
    key(block('c'), 'ArrowDown');
    expect(live()).toContain('Over the blocks.');
    key(block('c'), 'Enter');
    expect(onChange).toHaveBeenCalledWith(['a', 'b']);
  });

  test('a bank block can be picked up and dropped into the answer', () => {
    const onChange = render({ placed: ['a'] });
    focusBlock('b');
    key(block('b'), 'Enter');
    key(block('b'), 'ArrowUp');
    key(block('b'), 'Enter');
    expect(onChange).toHaveBeenCalledWith(['b', 'a']);
  });

  test('a problem mark touches only the highlighted block', () => {
    render({ placed: ['a', 'b', 'f'], marks: { kind: 'problem', highlight: 'f' } });
    const marked = [...container.querySelectorAll('[data-mark]')];
    expect(marked).toEqual([block('f')]);
    expect(block('f').getAttribute('data-mark')).toBe('problem');
    expect(block('f').textContent).toContain('Problem block');
    expect(block('a').textContent).not.toContain('Problem block');
  });

  test('a solved mark marks every answer block good', () => {
    render({ placed: ['a', 'b'], marks: { kind: 'solved' } });
    expect(block('a').getAttribute('data-mark')).toBe('good');
    expect(block('b').getAttribute('data-mark')).toBe('good');
    expect(block('x').hasAttribute('data-mark')).toBe(false);
  });

  test('locked: click and keys do nothing', () => {
    const onChange = render({ placed: ['a'], locked: true });
    expect(block('a').getAttribute('aria-disabled')).toBe('true');
    expect(block('e').getAttribute('aria-disabled')).toBe('true');
    click(block('e'));
    click(block('a'));
    focusBlock('a');
    key(block('a'), 'Enter');
    key(block('a'), ' ');
    expect(onChange).not.toHaveBeenCalled();
    expect(block('a').hasAttribute('data-carrying')).toBe(false);
  });
});
