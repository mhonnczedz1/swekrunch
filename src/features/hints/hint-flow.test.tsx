import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, expectTypeOf, test, vi } from 'vitest';
import type { HintLevel as UiHintLevel } from '@/ui';
import * as api from './index';
import type { HintLevel } from './index';
import { ANSWER_NOTES, HintFlow } from './hint-flow';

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

const HINTS = ['First nudge', 'Second nudge'] as const;

function button(): HTMLButtonElement | null {
  return container.querySelector('button');
}

function press() {
  act(() => {
    button()!.click();
  });
}

function cards(): string[] {
  return [...container.querySelectorAll('[data-hint-card]')].map(
    (card) => card.querySelector('p')?.previousElementSibling?.textContent ?? '',
  );
}

function Parent({
  onLevel,
  onReveal,
  done,
}: {
  onLevel: (next: HintLevel) => void;
  onReveal: () => void;
  done?: boolean;
}) {
  const [level, setLevel] = useState<HintLevel>(0);
  return (
    <HintFlow
      hints={HINTS}
      level={level}
      onLevel={(next) => {
        onLevel(next);
        setLevel(next);
      }}
      onReveal={onReveal}
      answerNote={ANSWER_NOTES.puzzle}
      done={done}
    />
  );
}

describe('HintFlow', () => {
  test('three presses move the level 1, 2, 3 and report one reveal', () => {
    const onLevel = vi.fn();
    const onReveal = vi.fn();
    act(() => root.render(<Parent onLevel={onLevel} onReveal={onReveal} />));
    expect(button()?.textContent).toBe('Need a hint?');

    press();
    expect(button()?.textContent).toBe('Another hint');
    press();
    expect(button()?.textContent).toBe('Show the answer');
    expect(onReveal).not.toHaveBeenCalled();
    press();

    expect(onLevel.mock.calls.map((call) => call[0])).toEqual([1, 2, 3]);
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(cards()).toEqual(['Hint 1', 'Hint 2', 'Answer shown']);
    expect(button()).toBeNull();
  });

  test('shows the answer note on the reveal card', () => {
    act(() =>
      root.render(
        <HintFlow
          hints={HINTS}
          level={3}
          onLevel={() => {}}
          onReveal={() => {}}
          answerNote={ANSWER_NOTES.check}
        />,
      ),
    );
    expect(container.querySelector('[data-hint-card="answer"]')?.textContent).toContain(
      ANSWER_NOTES.check,
    );
  });

  test('two quick clicks on Show the answer report one reveal, even with no re-render', () => {
    const onLevel = vi.fn();
    const onReveal = vi.fn();
    act(() =>
      root.render(
        <HintFlow
          hints={HINTS}
          level={2}
          onLevel={onLevel}
          onReveal={onReveal}
          answerNote={ANSWER_NOTES.puzzle}
        />,
      ),
    );
    expect(button()?.textContent).toBe('Show the answer');
    press();
    press();
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(onLevel).toHaveBeenCalledTimes(1);
    expect(onLevel).toHaveBeenCalledWith(3);
  });

  test('mounted at level 3 shows no button and reports no reveal', () => {
    const onReveal = vi.fn();
    act(() =>
      root.render(
        <HintFlow
          hints={HINTS}
          level={3}
          onLevel={() => {}}
          onReveal={onReveal}
          answerNote={ANSWER_NOTES.puzzle}
        />,
      ),
    );
    expect(button()).toBeNull();
    expect(onReveal).not.toHaveBeenCalled();
    expect(cards()).toEqual(['Hint 1', 'Hint 2', 'Answer shown']);
  });

  test('shows hint text through inlineText, without markup characters', () => {
    act(() =>
      root.render(
        <HintFlow
          hints={['Use **mod**', 'b']}
          level={2}
          onLevel={() => {}}
          onReveal={() => {}}
          answerNote={ANSWER_NOTES.puzzle}
        />,
      ),
    );
    const first = container.querySelector('[data-hint-card="1"] p');
    expect(first?.textContent).toBe('Use mod');
    expect(container.textContent).not.toContain('**');
  });

  test('done hides the button and keeps the cards', () => {
    act(() =>
      root.render(
        <HintFlow
          hints={HINTS}
          level={2}
          onLevel={() => {}}
          onReveal={() => {}}
          answerNote={ANSWER_NOTES.puzzle}
          done
        />,
      ),
    );
    expect(button()).toBeNull();
    expect(cards()).toEqual(['Hint 1', 'Hint 2']);
  });

  test('a caller that ignores the level change cannot make the reveal fire twice later', () => {
    const onReveal = vi.fn();
    const props = {
      hints: HINTS,
      onLevel: () => {},
      onReveal,
      answerNote: ANSWER_NOTES.puzzle,
    };
    act(() => root.render(<HintFlow {...props} level={2} />));
    press();
    act(() => root.render(<HintFlow {...props} level={2} />));
    press();
    expect(onReveal).toHaveBeenCalledTimes(1);
  });
});

describe('HintFlow reuse', () => {
  test('re-arms the reveal when the level drops, so a second reveal is reported', () => {
    const onReveal = vi.fn();
    const props = { hints: HINTS, onLevel: () => {}, onReveal, answerNote: ANSWER_NOTES.puzzle };
    act(() => root.render(<HintFlow {...props} level={2} />));
    press();
    act(() => root.render(<HintFlow {...props} level={3} />));
    act(() => root.render(<HintFlow {...props} level={0} />));
    act(() => root.render(<HintFlow {...props} level={2} />));
    press();
    expect(onReveal).toHaveBeenCalledTimes(2);
  });
});

describe('ANSWER_NOTES', () => {
  test('has the two notes', () => {
    expect(ANSWER_NOTES.puzzle).toBe(
      'Here is one correct order. Read it through once. This puzzle comes back in your next review.',
    );
    expect(ANSWER_NOTES.check).toBe(
      'The right answer is marked. This question comes back in your next review.',
    );
  });
});

describe('public API', () => {
  test('index re-exports the hint flow, the level helpers, and the event builders', () => {
    expect(api.HintFlow).toBe(HintFlow);
    expect(api.ANSWER_NOTES).toBe(ANSWER_NOTES);
    for (const name of [
      'requestHint',
      'hintsUsedOf',
      'isRevealed',
      'puzzleCheckEvent',
      'puzzleRevealEvent',
      'checkAnswerEvent',
      'checkRevealEvent',
    ] as const) {
      expect(typeof api[name]).toBe('function');
    }
  });

  test('HintLevel equals the design-system HintLevel', () => {
    expectTypeOf<HintLevel>().toEqualTypeOf<UiHintLevel>();
  });
});
