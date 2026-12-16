import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ViewResult } from '@/store';
import { EMPTY_FACTS } from '@/features/nav';
import { buildPathModel, noMastery } from './model';
import { resetPathScroll } from './path-home';
import { PathHomeScreen } from './path-home-screen';
import type { PathScreenProps } from './path-home-screen';
import { fixtureContent, lessonsFixture } from './testing/fixtures';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

class Stub {
  observe(): void {}
  disconnect(): void {}
  unobserve(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}
const originalIO = globalThis.IntersectionObserver;

const content = fixtureContent();
const lessons = lessonsFixture([]) as unknown as ViewResult<'lessons'>;
const model = buildPathModel(content, { lessons: lessonsFixture([]), mastery: noMastery });
const steps = () => Promise.resolve([]);
const props = (extra: Partial<PathScreenProps> = {}): PathScreenProps => ({
  model,
  lessons,
  content,
  steps,
  nextReview: () => null,
  today: '2026-01-02',
  facts: EMPTY_FACTS,
  ...extra,
});

let container: HTMLElement;
let root: Root;
beforeEach(() => {
  document.body.innerHTML = '';
  globalThis.IntersectionObserver = Stub as unknown as typeof IntersectionObserver;
  Element.prototype.scrollIntoView = (() => {}) as typeof Element.prototype.scrollIntoView;
  window.scrollTo = (() => {}) as typeof window.scrollTo;
  resetPathScroll();
  // happy-dom has no Popover API.
  const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
  proto.showPopover = function (this: HTMLElement) {
    this.setAttribute('data-shown', '');
  };
  proto.hidePopover = function (this: HTMLElement) {
    this.removeAttribute('data-shown');
  };
  const matches = HTMLElement.prototype.matches;
  vi.spyOn(HTMLElement.prototype, 'matches').mockImplementation(function (this: HTMLElement, sel: string) {
    return sel === ':popover-open' ? this.hasAttribute('data-shown') : matches.call(this, sel);
  } as typeof matches);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  globalThis.IntersectionObserver = originalIO;
  resetPathScroll();
  vi.restoreAllMocks();
});

// The shared Popover plays an exit animation, so it leaves the top layer only once that finishes.
const exited = () => vi.waitFor(() => expect(shown()).toBeNull(), { timeout: 2000 });
const building = (id: string): HTMLButtonElement => container.querySelector<HTMLButtonElement>(`button[data-lesson="${id}"]`)!;
const dialog = (): HTMLElement | null => container.querySelector<HTMLElement>('[role="dialog"]');
const shown = (): HTMLElement | null => container.querySelector<HTMLElement>('[role="dialog"][data-shown]');

describe('PathHomeScreen popovers', () => {
  it('opens a dialog named by the lesson from a building, and the same building closes it', async () => {
    await act(async () => root.render(<PathHomeScreen {...props()} />));
    const b = building('arr-1');
    expect(b.getAttribute('aria-haspopup')).toBe('dialog');
    expect(b.getAttribute('aria-expanded')).toBe('false');
    expect(shown()).toBeNull();

    await act(async () => b.click());
    const d = shown()!;
    expect(d.getAttribute('aria-label')).toBe('What an array really is');
    expect(b.getAttribute('aria-expanded')).toBe('true');
    expect(b.closest('section')?.getAttribute('data-open')).toBe('true');
    expect(b.nextElementSibling).toBe(d);
    expect(container.querySelectorAll('section[data-open]')).toHaveLength(1);

    await act(async () => b.click());
    expect(b.getAttribute('aria-expanded')).toBe('false');
    await exited();
    expect(shown()).toBeNull();
    expect(b.closest('section')?.hasAttribute('data-open')).toBe(false);
  });

  it('moves to another building and keeps one dialog open', async () => {
    await act(async () => root.render(<PathHomeScreen {...props()} />));
    await act(async () => building('arr-1').click());
    await act(async () => building('bo-1').click());
    expect(container.querySelectorAll('[role="dialog"][data-shown]')).toHaveLength(1);
    expect(building('bo-1').nextElementSibling).toBe(shown());
    expect(building('arr-1').getAttribute('aria-expanded')).toBe('false');
    expect(building('bo-1').getAttribute('aria-expanded')).toBe('true');
  });

  it('keeps the dialog mounted next to its building while it closes, so focus can return', async () => {
    await act(async () => root.render(<PathHomeScreen {...props()} />));
    const b = building('arr-1');
    await act(async () => b.click());
    const link = shown()!.querySelector<HTMLElement>('a')!;
    expect(document.activeElement).toBe(link);
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(document.activeElement).toBe(b);
    await exited();
    expect(shown()).toBeNull();
    expect(dialog()).not.toBeNull();
    expect(document.activeElement).toBe(b);
  });

  it('calls onSelectLesson with the lesson ID', async () => {
    const spy = vi.fn();
    await act(async () => root.render(<PathHomeScreen {...props({ onSelectLesson: spy })} />));
    await act(async () => building('arr-2').click());
    expect(spy).toHaveBeenCalledWith('arr-2');
  });
});
