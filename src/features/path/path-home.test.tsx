import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PathHome, resetPathScroll } from './path-home';
import { buildPathModel, noMastery } from './model';
import { fixtureContent, lessonsFixture } from './testing/fixtures';
import type { PathModel } from './model';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const model = (): PathModel =>
  buildPathModel(fixtureContent(), { lessons: lessonsFixture([]), mastery: noMastery });

class Stub {
  observe(): void {}
  disconnect(): void {}
  unobserve(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}
const original = globalThis.IntersectionObserver;

let container: HTMLElement;
let root: Root | null;
let scrollIntoView: ReturnType<typeof vi.fn>;
let scrollTo: ReturnType<typeof vi.fn>;
let errors: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  document.body.innerHTML = '';
  globalThis.IntersectionObserver = Stub as unknown as typeof IntersectionObserver;
  container = document.createElement('div');
  document.body.append(container);
  root = null;
  resetPathScroll();
  scrollIntoView = vi.fn();
  scrollTo = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView as unknown as typeof Element.prototype.scrollIntoView;
  window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  act(() => root?.unmount());
  globalThis.IntersectionObserver = original;
  errors.mockRestore();
});

function mount(m: PathModel): void {
  root = createRoot(container);
  act(() => root!.render(<PathHome model={m} />));
}
const sections = (): HTMLElement[] => [...container.querySelectorAll<HTMLElement>('section[data-unit]')];

describe('PathHome', () => {
  it('renders units in order with banners and links', () => {
    mount(model());
    const ids = sections().map((s) => s.dataset.unit);
    expect(ids[0]).toBe('arrays');
    expect(ids).toHaveLength(7);
    expect(ids.at(-1)).toBe('sliding-window');
    const banners = [...container.querySelectorAll('[role="group"]')];
    expect(banners).toHaveLength(2);
    const parent = sections()[0]!.parentElement!;
    const kids = [...parent.children];
    expect(kids.indexOf(banners[0]!)).toBe(kids.indexOf(sections()[0]!) - 1);
    const twoPointers = container.querySelector('[data-unit="two-pointers"]')!;
    expect(twoPointers.previousElementSibling).toBe(banners[1]);
    expect(banners[0]!.getAttribute('aria-label')).toBe('Data Structures');
    expect(banners[0]!.textContent).toContain('Course 1 of 2');
    const links = container.querySelectorAll('[data-link]');
    expect(links).toHaveLength(5);
    for (const l of links) expect(l.getAttribute('aria-hidden')).toBe('true');
  });

  it('sets --zig per island', () => {
    mount(model());
    expect(sections().slice(0, 5).map((s) => s.style.getPropertyValue('--zig'))).toEqual(['0', '1', '0', '-1', '0']);
  });

  it('centers the here unit once, with no smooth behavior', () => {
    const m = model();
    mount(m);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.instances[0]).toBe(container.querySelector('[data-here="true"]'));
    expect(scrollIntoView.mock.calls[0]![0]).toEqual({ block: 'center' });
  });

  it('centers the last unit when nothing is up next', () => {
    const m = model();
    const units = m.units.map((u) => ({ ...u, here: false }));
    mount({ courses: m.courses.map((c) => ({ ...c, units: c.units.map((u) => units[u.index]!) })), units, here: null });
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.instances[0]).toBe(sections().at(-1));
  });

  it('restores the saved scroll on the next mount', () => {
    const m = model();
    mount(m);
    Object.defineProperty(window, 'scrollY', { value: 640, configurable: true });
    act(() => root!.unmount());
    root = null;
    scrollIntoView.mockClear();
    mount(m);
    expect(scrollTo).toHaveBeenCalledWith(0, 640);
    expect(scrollIntoView).not.toHaveBeenCalled();
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  });

  it('renders nothing for an empty model, without errors', () => {
    mount({ courses: [], units: [], here: null });
    expect(sections()).toHaveLength(0);
    expect(container.querySelectorAll('[role="group"]')).toHaveLength(0);
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
  });

  it('orders building buttons units bottom to top, lessons left to right', () => {
    const m = model();
    mount(m);
    const expected = m.units.flatMap((u) => u.lessons.map((l) => l.id));
    const got = [...container.querySelectorAll<HTMLElement>('button[data-lesson]')].map((b) => b.dataset.lesson);
    expect(got).toEqual(expected);
  });
});
