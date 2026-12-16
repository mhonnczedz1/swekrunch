import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ViewResult } from '@/store';
import { makeUnit } from '../testing/fixtures';
import type { BuildingState, PathModel } from '../model';
import type { LessonStep, StepsLookup } from '../steps';
import { LessonPopoverBody, PathPopover } from './lesson-popover';
import type { PathPopoverProps } from './lesson-popover';
import type { PopoverContent } from './content';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLElement;
let root: Root;
beforeEach(() => {
  // happy-dom has no Popover API.
  const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
  proto.showPopover = function (this: HTMLElement) {
    this.setAttribute('data-open', '');
  };
  proto.hidePopover = function (this: HTMLElement) {
    this.removeAttribute('data-open');
  };
  const matches = HTMLElement.prototype.matches;
  vi.spyOn(HTMLElement.prototype, 'matches').mockImplementation(function (this: HTMLElement, sel: string) {
    return sel === ':popover-open' ? this.hasAttribute('data-open') : matches.call(this, sel);
  } as typeof matches);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

const content: PopoverContent = {
  label: 'Lesson',
  kicker: 'Unit · Lesson 1 · Not started',
  title: 'Hash maps',
  body: 'About hashing.',
  actions: [
    { kind: 'start', label: 'Start', href: '/learn/a', variant: 'primary' },
    { kind: 'diagnostic', label: 'Already know this?', href: '/diag', variant: 'quiet', ariaLabel: 'Take the diagnostic' },
  ],
};

describe('LessonPopoverBody', () => {
  it('renders kicker, h2 title, body, and links in order', async () => {
    await act(async () => root.render(<LessonPopoverBody content={content} />));
    expect(container.querySelector('[data-kicker="accent"]')?.textContent).toBe('Unit · Lesson 1 · Not started');
    expect(container.querySelector('h2')?.textContent).toBe('Hash maps');
    expect(container.querySelector('p')?.textContent).toBe('About hashing.');
    const links = [...container.querySelectorAll('a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/learn/a', '/diag']);
    expect(links.map((a) => a.getAttribute('aria-label') ?? a.textContent)).toEqual(['Start', 'Take the diagnostic']);
  });

  it('skips an empty body', async () => {
    await act(async () => root.render(<LessonPopoverBody content={{ ...content, body: '' }} />));
    expect(container.querySelector('p')).toBeNull();
  });
});

const modelOf = (state: BuildingState): PathModel => {
  const unit = makeUnit([['a', state]], { title: 'Unit X' });
  return { courses: [], units: [unit], here: null };
};
const lessonsView = (lastStepId: string | null): ViewResult<'lessons'> =>
  ({
    lessons: { a: { status: 'in-progress', builtBy: null, builtAt: null, lastStepId, stepsSeen: [], lastTouchedAt: 1 } },
    units: {},
    courses: {},
    upNext: null,
  }) as unknown as ViewResult<'lessons'>;
const steps9 = Array.from({ length: 9 }, (_, i): LessonStep => ({ id: `s${i + 1}`, kind: 'hook' }));
const getLesson = () => undefined;

function view(
  anchor: HTMLButtonElement,
  model: PathModel,
  lookup: StepsLookup,
  lessonId = 'a',
  extra: Partial<PathPopoverProps> = {},
) {
  return (
    <PathPopover
      open={{ lessonId, anchor }}
      model={model}
      lessons={lessonsView('s6')}
      content={{ getLesson }}
      steps={lookup}
      nextReview={() => null}
      today="2026-12-16"
      onClose={() => {}}
      {...extra}
    />
  );
}

describe('PathPopover', () => {
  let anchor: HTMLButtonElement;
  beforeEach(() => {
    anchor = document.createElement('button');
    document.body.append(anchor);
  });
  afterEach(() => anchor.remove());

  it('loads steps once for an in-progress lesson and shows the step', async () => {
    const lookup = vi.fn<StepsLookup>(() => Promise.resolve(steps9));
    await act(async () => root.render(view(anchor, modelOf({ kind: 'in-progress' }), lookup)));
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup).toHaveBeenCalledWith('a');
    expect(container.textContent).toContain('Step 6 of 9. Your place is saved.');
  });

  it('never loads steps for a built lesson', async () => {
    const lookup = vi.fn<StepsLookup>(() => Promise.resolve(steps9));
    await act(async () => root.render(view(anchor, modelOf({ kind: 'built', level: 1, due: false }), lookup)));
    expect(lookup).not.toHaveBeenCalled();
  });

  it('falls back to the plain body when the lookup rejects', async () => {
    const lookup: StepsLookup = () => Promise.reject(new Error('offline'));
    await act(async () => root.render(view(anchor, modelOf({ kind: 'in-progress' }), lookup)));
    expect(container.textContent).toContain('Your place is saved.');
    expect(container.textContent).not.toContain('Step ');
  });

  it('renders nothing for a lesson missing from the model', async () => {
    const lookup: StepsLookup = () => Promise.resolve(steps9);
    await act(async () => root.render(view(anchor, modelOf({ kind: 'in-progress' }), lookup, 'missing')));
    expect(container.innerHTML).toBe('');
  });

  it('updates in place when the lesson becomes built', async () => {
    const lookup: StepsLookup = () => Promise.resolve(steps9);
    await act(async () => root.render(view(anchor, modelOf({ kind: 'in-progress' }), lookup)));
    await act(async () => root.render(view(anchor, modelOf({ kind: 'built', level: 1, due: false }), lookup)));
    expect(container.textContent).toContain('Level 1 of 3');
  });

  it('passes each action variant to its link', async () => {
    const lookup: StepsLookup = () => Promise.resolve(steps9);
    await act(async () => root.render(view(anchor, modelOf({ kind: 'not-started' }), lookup)));
    const variants = [...container.querySelectorAll('a')].map((a) => a.getAttribute('data-variant'));
    expect(variants).toEqual(['primary', 'quiet']);
  });

  it('shows the next review date for a built lesson', async () => {
    const lookup: StepsLookup = () => Promise.resolve(steps9);
    await act(async () =>
      root.render(
        view(anchor, modelOf({ kind: 'built', level: 1, due: false }), lookup, 'a', { nextReview: () => '2026-12-19' }),
      ),
    );
    expect(container.textContent).toContain('Next review in 3 days.');
  });

  it('is an open dialog labelled with the lesson title', async () => {
    const lookup: StepsLookup = () => Promise.resolve(steps9);
    await act(async () => root.render(view(anchor, modelOf({ kind: 'in-progress' }), lookup)));
    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog?.getAttribute('aria-label')).toBe('Title of a');
    expect(dialog?.hasAttribute('data-open')).toBe(true);
  });

  it('calls onClose with escape', async () => {
    const lookup: StepsLookup = () => Promise.resolve(steps9);
    const onClose = vi.fn();
    await act(async () => root.render(view(anchor, modelOf({ kind: 'in-progress' }), lookup, 'a', { onClose })));
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(onClose).toHaveBeenCalledWith('escape');
  });

  it('returns focus to the anchor and hides when closed', async () => {
    const lookup: StepsLookup = () => Promise.resolve(steps9);
    const model = modelOf({ kind: 'in-progress' });
    await act(async () => root.render(view(anchor, model, lookup)));
    expect(container.contains(document.activeElement)).toBe(true);
    await act(async () => root.render(view(anchor, model, lookup, 'a', { open: null })));
    expect(document.activeElement).toBe(anchor);
    // The shared Popover plays an exit animation, so it hides once that finishes.
    await vi.waitFor(() => expect(container.querySelector('[role="dialog"]')?.hasAttribute('data-open')).toBe(false), {
      timeout: 2000,
    });
  });

  it('returns focus to the anchor after Escape closes it', async () => {
    const lookup: StepsLookup = () => Promise.resolve(steps9);
    const model = modelOf({ kind: 'in-progress' });
    let isOpen = true;
    const render = () =>
      root.render(
        view(anchor, model, lookup, 'a', {
          open: isOpen ? { lessonId: 'a', anchor } : null,
          onClose: () => {
            isOpen = false;
            render();
          },
        }),
      );
    await act(async () => render());
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(document.activeElement).toBe(anchor);
  });
});
