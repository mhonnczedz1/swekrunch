import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_FACTS } from '@/features/nav/facts';
import type { NavFacts } from '@/features/nav/facts';
import { FULL_FACTS, MVP_FACTS } from '@/features/nav/testing/facts';
import type { ViewResult } from '@/store';
import { ev, resetFixtures } from '@/store/testing/fixtures';
import { buildPathModel, noMastery } from '../model';
import type { LessonStep } from '../steps';
import { fixtureContent, lessonsFixture } from '../testing/fixtures';
import { resumeTarget } from './resume';
import { TodayPanel } from './today-panel';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLElement;
let root: Root;
beforeEach(() => {
  resetFixtures();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const nine: readonly LessonStep[] = Array.from({ length: 9 }, (_, i): LessonStep => ({
  id: `s${i + 1}`,
  kind: 'explain',
}));
const steps = () => Promise.resolve(nine);

async function show(facts: NavFacts, events: Parameters<typeof lessonsFixture>[0] = []): Promise<HTMLElement> {
  const view = lessonsFixture(events);
  const model = buildPathModel(fixtureContent(), { lessons: view, mastery: noMastery });
  const lessons = view as unknown as ViewResult<'lessons'>;
  const target = resumeTarget(model, lessons.upNext);
  await act(async () => {
    root.render(
      <TodayPanel
        model={model}
        target={target}
        lessons={lessons}
        facts={facts}
        steps={steps}
        pathTitle="Interview ready"
      />,
    );
    await Promise.resolve();
    await Promise.resolve();
  });
  return container.querySelector('aside[aria-label="Today"]') as HTMLElement;
}

const inProgress = [ev('lesson.step', { lesson: 'hm-3', stepId: 's6', stepKind: 'read' })];

describe('TodayPanel with every fact', () => {
  it('shows the six cards in order', async () => {
    const panel = await show(FULL_FACTS, inProgress);
    const hrefs = [...panel.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs[0]).toBe('/progress');
    expect(panel.querySelector('a[href="/progress"]')?.getAttribute('aria-label')).toBe('12 day streak');
    expect(hrefs[1]).toBe('/daily');
    expect(panel.children[1]?.textContent).toContain('Daily quiz · 7 questions');
    const cards = [...panel.querySelectorAll('[data-card]')];
    expect(cards.map((c) => c.getAttribute('data-card'))).toEqual(['hot', 'default', 'default', 'default']);
    expect(cards[0]?.textContent).toContain('Up next · ');
    expect(cards[0]?.textContent).toContain('Resume · step 6');
    expect(cards[1]?.textContent).toMatch(/\d+ lessons due/);
    expect(cards[1]?.textContent).toContain('Start review');
    expect(cards[2]?.textContent).toContain('Interview ready · Course 1 of 2');
    expect(cards[2]?.textContent).toContain('of 14 lessons built');
    expect(cards[3]?.textContent).toContain('12 rules saved. Latest: "More than about 3/4 full? Grow the table."');
    expect(panel.querySelector('a[href="/cheat-sheet"]')).not.toBeNull();
  });

  it('draws 9 step segments with the sixth current', async () => {
    const panel = await show(FULL_FACTS, inProgress);
    const list = panel.querySelector('ol[aria-label="Lesson progress"]')!;
    const items = [...list.querySelectorAll('li')];
    expect(items).toHaveLength(9);
    expect(items.findIndex((li) => li.getAttribute('aria-current') === 'step')).toBe(5);
    expect(items.filter((li) => li.getAttribute('aria-current') === 'step')).toHaveLength(1);
  });

  it('gives the course progress bar the built and total counts', async () => {
    const panel = await show(FULL_FACTS, [...inProgress, ev('lesson.done', { lesson: 'hm-1' })]);
    const bar = panel.querySelector('[role="progressbar"][aria-label="Course progress"]')!;
    expect(bar.getAttribute('aria-valuenow')).toBe('1');
    expect(bar.getAttribute('aria-valuemax')).toBe('14');
  });

  it('shows Nothing due with no link for an empty review set', async () => {
    const panel = await show({ ...FULL_FACTS, reviewDue: { lessons: [] } }, inProgress);
    expect(panel.textContent).toContain('Nothing due');
    expect(panel.querySelector('a[href="/review"]')).toBeNull();
  });
});

describe('TodayPanel with the MVP facts', () => {
  it('shows only Up next and course progress', async () => {
    const panel = await show(MVP_FACTS, inProgress);
    const cards = [...panel.querySelectorAll('[data-card]')];
    expect(cards).toHaveLength(2);
    expect(cards[0]?.getAttribute('data-card')).toBe('hot');
    expect(cards[1]?.textContent).toContain('lessons built');
    expect(
      panel.querySelector('a[href="/progress"], a[href="/daily"], a[href="/cheat-sheet"], a[href="/review"]'),
    ).toBeNull();
    expect(panel.querySelector('[data-count]')).toBeNull();
    expect(panel.textContent).not.toMatch(/null|undefined|NaN/);
  });

  it('has the same two cards with the empty facts and a fresh start', async () => {
    const panel = await show(EMPTY_FACTS);
    const cards = [...panel.querySelectorAll('[data-card]')];
    expect(cards).toHaveLength(2);
    expect(cards[0]?.textContent).toContain('Start');
    expect(panel.querySelector('ol')).toBeNull();
    expect(panel.textContent).not.toMatch(/null|undefined|NaN/);
  });

  it('shows no Up next card when every lesson is built', async () => {
    const built = fixtureContent()
      .lessonsInPathOrder()
      .map((l) => ev('lesson.done', { lesson: l.id }));
    const panel = await show(MVP_FACTS, built);
    const cards = [...panel.querySelectorAll('[data-card]')];
    expect(cards).toHaveLength(1);
    expect(panel.querySelector('[data-card="hot"]')).toBeNull();
    expect(panel.textContent).not.toMatch(/null|undefined|NaN/);
  });

  it('shows the cheat sheet card only once the count is above 0', async () => {
    const panel = await show({ ...MVP_FACTS, cheatSheet: { count: 1, latest: null } });
    expect(panel.textContent).toContain('1 rule saved.');
    expect(panel.textContent).not.toContain('Latest');
  });
});
