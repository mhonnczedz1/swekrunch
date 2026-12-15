import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { FIXTURE_FIGURES } from '@/features/lesson/testing/fixture-figures';
import { MdBody, MdInline, hasFigureLine } from './md';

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

const MAIN = { name: 'fxBox', caption: 'Main figure', props: { label: 'main' } };
const CHAIN = { name: 'fxBox', caption: 'Chain figure', props: { label: 'chain' } };

function body(source: string, extra: Partial<Parameters<typeof MdBody>[0]> = {}) {
  act(() =>
    root.render(
      <MdBody source={source} figures={FIXTURE_FIGURES} figure={MAIN} extra={{ chain: CHAIN }} {...extra} />,
    ),
  );
}
const $ = (selector: string) => container.querySelector(selector);
const $$ = (selector: string) => [...container.querySelectorAll(selector)];

describe('MdBody blocks', () => {
  test('paragraphs, ## and ### headings, and lists', () => {
    body('First paragraph.\n\n## Big\n\n### Small\n\n- one\n- two\n\n1. first\n2. second');
    expect($$('p').map((p) => p.textContent)).toContain('First paragraph.');
    expect($('h2')?.textContent).toBe('Big');
    expect($('h3')?.textContent).toBe('Small');
    expect($$('ul > li').map((li) => li.textContent)).toEqual(['one', 'two']);
    expect($$('ol > li').map((li) => li.textContent)).toEqual(['first', 'second']);
  });

  test('**b** renders <strong>, *i* renders <em>, and `c` renders <code>', () => {
    body('A **bold** and *soft* and `code` word.');
    expect($('strong')?.textContent).toBe('bold');
    expect($('em')?.textContent).toBe('soft');
    expect($('code')?.textContent).toBe('code');
  });

  test('a link opens in a new tab with rel="noopener noreferrer"', () => {
    body('See [the docs](https://example.com/docs).');
    const a = $('a');
    expect(a?.getAttribute('href')).toBe('https://example.com/docs');
    expect(a?.getAttribute('target')).toBe('_blank');
    expect(a?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(a?.textContent).toBe('the docs');
  });
});

describe('MdBody cards', () => {
  test(':::analogy renders the analogy card', () => {
    body(':::analogy\nLike a coat hook.\n:::');
    const card = $('[data-card="analogy"]');
    expect(card).not.toBeNull();
    expect(card?.textContent).toContain('Like a coat hook.');
  });

  test(':::card [title] renders a card with the title in an h3', () => {
    body(':::card Pegs\nA peg holds a coat.\n:::');
    const card = $('[data-card="default"]');
    expect(card?.querySelector('h3')?.textContent).toBe('Pegs');
    expect(card?.textContent).toContain('A peg holds a coat.');
  });

  test('a card without a title has no h3', () => {
    body(':::card\nJust text.\n:::');
    expect($('[data-card="default"] h3')).toBeNull();
  });

  test('two adjacent cards share one group with 2 children', () => {
    body(':::card One\nFirst.\n:::\n\n:::card Two\nSecond.\n:::');
    const cards = $$('[data-card]');
    expect(cards).toHaveLength(2);
    const group = cards[0]!.parentElement!;
    expect(cards[1]!.parentElement).toBe(group);
    expect(group.children).toHaveLength(2);
  });

  test('three cards in a row share one group with 3 children', () => {
    body(':::card A\na\n:::\n\n:::card B\nb\n:::\n\n:::card C\nc\n:::');
    const cards = $$('[data-card]');
    const group = cards[0]!.parentElement!;
    expect(cards.every((c) => c.parentElement === group)).toBe(true);
    expect(group.children).toHaveLength(3);
  });
});

describe('MdBody figures', () => {
  test('[[figure]] renders the main figure once, in place', () => {
    body('Before.\n\n[[figure]]\n\nAfter.');
    expect($$('figure')).toHaveLength(1);
    expect($('figcaption')?.textContent).toBe('Main figure');
    expect($('svg[role="img"]')).not.toBeNull();
    const [before, after] = $$('p');
    const figure = $('figure')!;
    expect(before!.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(figure.compareDocumentPosition(after!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('without a [[figure]] line, MdBody draws no main figure (the step places it)', () => {
    body('Just text.');
    expect($$('figure')).toHaveLength(0);
  });

  test('[[figure:chain]] renders extra.chain', () => {
    body('Look:\n\n[[figure:chain]]');
    expect($$('figure')).toHaveLength(1);
    expect($('figcaption')?.textContent).toBe('Chain figure');
    expect($('svg text')?.textContent).toBe('chain');
  });

  test('an unknown figure key renders nothing', () => {
    body('Look:\n\n[[figure:nope]]');
    expect($$('figure')).toHaveLength(0);
    expect($('svg')).toBeNull();
  });

  test('[[figure]] with no main figure renders nothing', () => {
    body('Look:\n\n[[figure]]', { figure: undefined });
    expect($$('figure')).toHaveLength(0);
  });

  test('the main figure and an extra one both render when both lines are present', () => {
    body('[[figure]]\n\n[[figure:chain]]');
    expect($$('figure').map((f) => f.querySelector('figcaption')?.textContent)).toEqual([
      'Main figure',
      'Chain figure',
    ]);
  });

  test('frameProps reach the main figure and win over its own props', () => {
    body('[[figure]]', { frameProps: { label: 'frame' } });
    expect($('svg text')?.textContent).toBe('frame');
  });
});

describe('MdInline', () => {
  test('renders inline code as <code>', () => {
    act(() => root.render(<MdInline source="Use `hash` here" />));
    expect($('code')?.textContent).toBe('hash');
    expect(container.textContent).toBe('Use hash here');
  });

  test('renders bold and italic', () => {
    act(() => root.render(<MdInline source="a **b** and *c*" />));
    expect($('strong')?.textContent).toBe('b');
    expect($('em')?.textContent).toBe('c');
  });

  test('renders links with rel="noopener noreferrer"', () => {
    act(() => root.render(<MdInline source="see [here](https://example.com)" />));
    expect($('a')?.getAttribute('rel')).toBe('noopener noreferrer');
  });
});

describe('hasFigureLine', () => {
  test('is true when the source has a [[figure]] line', () => {
    expect(hasFigureLine('a\n\n[[figure]]')).toBe(true);
  });

  test('is false without one', () => {
    expect(hasFigureLine('a')).toBe(false);
  });
});
