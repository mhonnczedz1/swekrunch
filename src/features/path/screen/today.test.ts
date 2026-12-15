// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { ev, resetFixtures } from '@/store/testing/fixtures';
import { EMPTY_FACTS, accountItem, mainNavItems, tabItems } from '@/features/nav/facts';
import { FULL_FACTS, LONG_FACTS, MVP_FACTS } from '@/features/nav/testing/facts';
import { buildPathModel, noMastery } from '../model';
import { stepBars } from '../steps';
import type { LessonStep } from '../steps';
import { FIXTURE_CATALOG, fixtureContent, lessonsFixture } from '../testing/fixtures';
import { resumeTarget } from './resume';
import { courseCard, dailyLine, reviewCard, ruleLine, upNextCard } from './today';

beforeEach(resetFixtures);

function modelFor(events: Parameters<typeof lessonsFixture>[0] = []) {
  const lessons = lessonsFixture(events);
  return { model: buildPathModel(fixtureContent(), { lessons, mastery: noMastery }), lessons };
}
const steps: LessonStep[] = Array.from({ length: 9 }, (_, i) => ({ id: `s${i + 1}`, kind: 'explain' as const }));

describe('courseCard', () => {
  it('shows the course of the suggested unit', () => {
    const { model } = modelFor();
    expect(courseCard(model, 'Interview ready')).toEqual({
      kicker: 'Interview ready · Course 1 of 2',
      title: 'Data Structures',
      line: '0 of 14 lessons built',
      built: 0,
      total: 14,
    });
  });
  it('shows the last course when everything is built', () => {
    const events = fixtureContent()
      .lessonsInPathOrder()
      .map((l) => ev('lesson.done', { lesson: l.id }));
    const { model } = modelFor(events);
    const card = courseCard(model, 'Interview ready');
    expect(card?.title).toBe('Core Patterns');
    expect(card?.kicker).toBe('Interview ready · Course 2 of 2');
  });
  it('is null for an empty model', () => {
    expect(courseCard({ courses: [], units: [], here: null }, 'X')).toBeNull();
  });
});

describe('upNextCard', () => {
  it('resumes with the step and bars', () => {
    const { model, lessons } = modelFor([ev('lesson.step', { lesson: 'hm-3', stepId: 's6', stepKind: 'read' })]);
    const target = resumeTarget(model, lessons.upNext)!;
    const card = upNextCard(target, { n: 6, of: 9 }, steps);
    expect(card.kicker).toBe('Up next · Hash Maps');
    expect(card.actionLabel).toBe('Resume · step 6');
    expect(card.href).toBe('/learn/ds/hash-maps/hm-3');
    expect(card.bars).toEqual(stepBars(steps, { n: 6, of: 9 }));
    expect(card.bars).toHaveLength(9);
  });
  it('resumes without a position', () => {
    const { model, lessons } = modelFor([ev('lesson.step', { lesson: 'hm-3', stepId: 's6', stepKind: 'read' })]);
    const card = upNextCard(resumeTarget(model, lessons.upNext)!, null, null);
    expect(card.actionLabel).toBe('Resume');
    expect(card.bars).toBeNull();
  });
  it('starts the next lesson', () => {
    const { model, lessons } = modelFor();
    const card = upNextCard(resumeTarget(model, lessons.upNext)!, null, null);
    expect(card.actionLabel).toBe('Start');
    expect(card.bars).toBeNull();
  });
});

describe('reviewCard', () => {
  const { model } = modelFor();
  it('counts one lesson', () => {
    expect(reviewCard({ lessons: ['hm-1'] }, model)).toEqual({
      title: '1 lesson due',
      body: 'From Hash Maps.',
      action: { label: 'Start review', href: '/review' },
    });
  });
  it('lists unit titles once, in path order', () => {
    const card = reviewCard(FULL_FACTS.reviewDue!, model);
    expect(card.title).toBe('7 lessons due');
    expect(card.body).toBe('From Arrays, Big-O, and Hash Maps.');
  });
  it('joins two units with and', () => {
    expect(reviewCard({ lessons: ['hm-1', 'arr-1'] }, model).body).toBe('From Arrays and Hash Maps.');
  });
  it('says nothing is due', () => {
    expect(reviewCard({ lessons: [] }, model)).toEqual({ title: 'Nothing due', body: null, action: null });
  });
  it('does not count lessons the model does not draw', () => {
    expect(reviewCard({ lessons: ['nope'] }, model).title).toBe('Nothing due');
    expect(reviewCard({ lessons: ['nope', 'arr-1'] }, model).title).toBe('1 lesson due');
  });
});

describe('dailyLine and ruleLine', () => {
  it('words the daily quiz', () => {
    expect(dailyLine({ questions: 7, done: null })).toBe('Daily quiz · 7 questions');
    expect(dailyLine({ questions: 7, done: { right: 6, of: 7 } })).toBe('Done today, 6 of 7');
  });
  it('words the rules', () => {
    const latest = 'More than about 3/4 full? Grow the table.';
    expect(ruleLine({ count: 12, latest })).toBe(`12 rules saved. Latest: "${latest}"`);
    expect(ruleLine({ count: 1, latest })).toBe(`1 rule saved. Latest: "${latest}"`);
    expect(ruleLine({ count: 12, latest: null })).toBe('12 rules saved.');
    expect(ruleLine({ count: 0, latest: null })).toBeNull();
  });
});

describe('copy hygiene', () => {
  it('never prints null, undefined, NaN, or pressure words', () => {
    const { model, lessons } = modelFor([ev('lesson.step', { lesson: 'hm-3', stepId: 's6', stepKind: 'read' })]);
    const target = resumeTarget(model, lessons.upNext)!;
    const out: string[] = [];
    for (const facts of [EMPTY_FACTS, MVP_FACTS, FULL_FACTS, LONG_FACTS]) {
      for (const i of [...mainNavItems(facts), accountItem(facts), ...tabItems(facts)]) {
        out.push(i.href, i.label, i.hint ?? '', i.count === undefined ? '' : String(i.count));
      }
      if (facts.reviewDue) {
        const r = reviewCard(facts.reviewDue, model);
        out.push(r.title, r.body ?? '', r.action?.label ?? '', r.action?.href ?? '');
      }
      if (facts.daily) out.push(dailyLine(facts.daily));
      if (facts.cheatSheet) out.push(ruleLine(facts.cheatSheet) ?? '');
    }
    out.push(dailyLine({ questions: 7, done: { right: 0, of: 7 } }), ruleLine({ count: 0, latest: null }) ?? '');
    const r0 = reviewCard({ lessons: [] }, model);
    out.push(r0.title, r0.body ?? '');
    for (const t of [upNextCard(target, { n: 6, of: 9 }, steps), upNextCard(target, null, null)]) {
      out.push(t.kicker, t.title, t.href, t.actionLabel, ...(t.bars ?? []).map((b) => b.label));
    }
    const card = courseCard(model, FIXTURE_CATALOG.path.title)!;
    out.push(card.kicker, card.title, card.line);
    for (const s of out) {
      expect(s).not.toMatch(/null|undefined|NaN/);
      expect(s).not.toMatch(/lock|up soon|test out|reward|points|don't lose/i);
    }
  });
});
