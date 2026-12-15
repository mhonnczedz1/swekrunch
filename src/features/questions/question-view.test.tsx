import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Question } from '@/content/schema';
import { grade } from './grade';
import { QuestionView } from './question-view';
import { seededOrder } from './shuffle';
import type { QuestionResponse } from './types';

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

const choice: Question = {
  format: 'choice',
  question: 'Pick one',
  options: [
    { id: 'a', text: 'Alpha', why: 'why a' },
    { id: 'b', text: 'Bravo', why: 'why b' },
    { id: 'c', text: 'Charlie', why: 'why c' },
    { id: 'd', text: 'Delta', why: 'why d' },
  ],
  answer: 'b',
};
const tf: Question = { format: 'truefalse', question: 'Is it?', answer: false, why: 'because' };
const match: Question = {
  format: 'match',
  question: 'Match',
  pairs: [
    { left: 'Left0', right: 'Right0' },
    { left: 'Left1', right: 'Right1' },
    { left: 'Left2', right: 'Right2' },
  ],
  why: 'pairs',
};

function view(
  question: Question,
  props: { response?: QuestionResponse | null; final?: boolean; revealed?: boolean; onResponse?: (r: QuestionResponse) => void } = {},
) {
  const response = props.response ?? null;
  act(() =>
    root.render(
      <QuestionView
        question={question}
        seed="q:1"
        response={response}
        onResponse={props.onResponse ?? (() => {})}
        final={props.final ? grade(question, response as QuestionResponse) : null}
        revealed={props.revealed}
      />,
    ),
  );
}
const buttons = () => [...container.querySelectorAll('button')];
const byText = (t: string) => buttons().find((b) => b.textContent?.includes(t))!;
const click = (el: Element) => act(() => (el as HTMLElement).click());

describe('choice', () => {
  test('options follow seededOrder and a click sends the id', () => {
    const onResponse = vi.fn();
    view(choice, { onResponse });
    const texts = ['Alpha', 'Bravo', 'Charlie', 'Delta'];
    const expected = seededOrder(4, 'q:1').map((i) => texts[i]);
    expect(buttons().map((b) => b.textContent!.trim())).toEqual(expected);
    click(byText('Charlie'));
    expect(onResponse).toHaveBeenCalledWith('c');
  });
  test('final marks right and wrong and disables', () => {
    view(choice, { response: 'c', final: true });
    expect(byText('Bravo').textContent).toContain('Right answer');
    expect(byText('Charlie').textContent).toContain('not right');
    expect(byText('Alpha').textContent).not.toContain('Right');
    expect(buttons().every((b) => b.disabled)).toBe(true);
  });
  test('revealed marks the right answer with no pick', () => {
    view(choice, { revealed: true });
    expect(byText('Bravo').textContent).toContain('Right answer');
    expect(buttons().filter((b) => b.textContent!.includes('not right'))).toHaveLength(0);
  });
});

describe('true or false', () => {
  test('aria-pressed follows the response and a click sends a boolean', () => {
    const onResponse = vi.fn();
    view(tf, { response: false, onResponse });
    expect(buttons().map((b) => b.textContent!.trim())).toEqual(['True', 'False']);
    expect(byText('False').getAttribute('aria-pressed')).toBe('true');
    expect(byText('True').getAttribute('aria-pressed')).toBe('false');
    click(byText('True'));
    expect(onResponse).toHaveBeenCalledWith(true);
  });
  test('final marks the right answer and the wrong pick', () => {
    view(tf, { response: true, final: true });
    expect(byText('False').textContent).toContain('Right answer');
    expect(byText('True').textContent).toContain('not right');
  });
  test('revealed marks the answer', () => {
    view(tf, { revealed: true });
    expect(byText('False').textContent).toContain('Right answer');
  });
});

describe('matching', () => {
  const rightOrder = () => seededOrder(3, 'q:1');
  const rightButton = (rightIdx: number) => byText(`Right${rightIdx}`);

  test('tap a left item then a right one pairs them', () => {
    const onResponse = vi.fn();
    view(match, { onResponse });
    click(byText('Left0'));
    expect(byText('Left0').getAttribute('aria-pressed')).toBe('true');
    click(rightButton(2));
    expect(onResponse).toHaveBeenCalledWith({ '0': '2' });
  });
  test('right items follow seededOrder', () => {
    view(match);
    const texts = buttons().map((b) => b.textContent!.trim()).filter((t) => t.startsWith('Right'));
    expect(texts).toEqual(rightOrder().map((i) => `Right${i}`));
  });
  test('a used right item moves', () => {
    const onResponse = vi.fn();
    view(match, { response: { '0': '1' }, onResponse });
    click(byText('Left2'));
    click(rightButton(1));
    expect(onResponse).toHaveBeenCalledWith({ '2': '1' });
  });
  test('tapping a paired left item unpairs it', () => {
    const onResponse = vi.fn();
    view(match, { response: { '0': '1', '1': '2' }, onResponse });
    click(byText('Left0'));
    expect(onResponse).toHaveBeenCalledWith({ '1': '2' });
  });
  test('paired items share a number badge', () => {
    view(match, { response: { '0': '1', '1': '2' } });
    expect(byText('Left0').textContent).toContain('1');
    expect(rightButton(1).textContent).toContain('1');
    expect(byText('Left1').textContent).toContain('2');
    expect(rightButton(2).textContent).toContain('2');
  });
  test('the select does the same and moves a used right item', () => {
    const onResponse = vi.fn();
    view(match, { response: { '0': '1' }, onResponse });
    const select = container.querySelector<HTMLSelectElement>('select[aria-label="Match for Left2"]')!;
    expect([...select.options].map((o) => o.text)).toEqual(['Choose a match', ...[...Array(3).keys()].map((i) => `Right${rightOrder()[i]}`)]);
    act(() => {
      select.value = '1';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(onResponse).toHaveBeenCalledWith({ '2': '1' });
  });
  test('final marks left rows and lists the right match for wrong pairs', () => {
    view(match, { response: { '0': '0', '1': '2', '2': '1' }, final: true });
    expect(byText('Left0').textContent).toContain('Right answer');
    expect(byText('Left1').textContent).toContain('not right');
    expect(container.textContent).toContain('Right match');
    expect(container.textContent).toContain('Left1 goes with Right1');
    expect(buttons().every((b) => b.disabled)).toBe(true);
    expect(container.querySelector('select')).toBeNull();
  });
  test('revealed shows the answer', () => {
    view(match, { revealed: true });
    expect(buttons().filter((b) => b.textContent!.startsWith('Left')).every((b) => b.textContent!.includes('Right answer'))).toBe(true);
  });
});
