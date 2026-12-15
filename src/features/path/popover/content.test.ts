// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { ev, resetFixtures } from '@/store/testing/fixtures';
import { buildPathModel, noMastery } from '../model';
import type { MasteryLookup, PathLesson, PathUnit } from '../model';
import { lessonHref } from '../routes';
import { fixtureContent, lessonsFixture, masteryFrom } from '../testing/fixtures';
import { noNextReview, popoverContent, relativeDay } from './content';

beforeEach(resetFixtures);

const TODAY = '2026-01-02';
const SUMMARY = 'How a hash map finds a value in one step.';

function unitFor(events: Parameters<typeof lessonsFixture>[0] = [], mastery: MasteryLookup = noMastery): PathUnit {
  const model = buildPathModel(fixtureContent(), { lessons: lessonsFixture(events), mastery });
  const unit = model.units.find((u) => u.id === 'hash-maps');
  if (!unit) throw new Error('no hash-maps');
  return unit;
}
const at = (unit: PathUnit, i: number): PathLesson => unit.lessons[i]!;
const done = (lesson: string) => ev('lesson.done', { lesson });
const base = { nextReview: null, position: null, today: TODAY } as const;

describe('popoverContent', () => {
  it('not started with a summary', () => {
    const unit = unitFor();
    const lesson = at(unit, 0);
    const c = popoverContent({ ...base, unit, lesson, summary: { summary: SUMMARY, concepts: [] } });
    expect(c.kicker).toBe('Hash Maps · Lesson 1 · Not started');
    expect(c.label).toBe(lesson.title);
    expect(c.title).toBe(lesson.title);
    expect(c.body).toBe(SUMMARY);
    expect(c.actions).toEqual([
      { kind: 'start', label: 'Start', href: lessonHref(unit, lesson.id), variant: 'primary' },
      {
        kind: 'diagnostic',
        label: 'Already know this?',
        href: '/diagnostic/ds/hash-maps',
        variant: 'quiet',
        ariaLabel: 'Already know this? Take the Hash Maps diagnostic',
      },
    ]);
  });

  it('not started without a summary lists concepts', () => {
    const unit = unitFor();
    const lesson = at(unit, 1);
    const concept = (title: string) => ({ id: title.toLowerCase(), title });
    const three = popoverContent({
      ...base,
      unit,
      lesson,
      summary: { summary: undefined, concepts: [concept('Buckets'), concept('Hashing'), concept('Load factor')] },
    });
    expect(three.body).toBe('Covers Buckets, Hashing, and Load factor.');
    expect(three.kicker).toBe('Hash Maps · Lesson 2 · Not started');
    const one = popoverContent({ ...base, unit, lesson, summary: { summary: undefined, concepts: [concept('Buckets')] } });
    expect(one.body).toBe('Covers Buckets.');
  });

  it('in progress', () => {
    const unit = unitFor([ev('lesson.step', { lesson: 'hm-1', stepId: 's1', stepKind: 'read' })]);
    const lesson = at(unit, 0);
    const withPos = popoverContent({ ...base, unit, lesson, summary: undefined, position: { n: 6, of: 9 } });
    expect(withPos.kicker.endsWith('· In progress')).toBe(true);
    expect(withPos.body).toBe('Step 6 of 9. Your place is saved.');
    expect(withPos.actions).toEqual([{ kind: 'resume', label: 'Resume', href: lessonHref(unit, 'hm-1'), variant: 'primary' }]);
    const noPos = popoverContent({ ...base, unit, lesson, summary: undefined });
    expect(noPos.body).toBe('Your place is saved.');
  });

  it('built', () => {
    const unit = unitFor([done('hm-1')], masteryFrom({ 'hm-1': { level: 2 } }));
    const lesson = at(unit, 0);
    const c = popoverContent({ ...base, unit, lesson, summary: undefined, nextReview: '2026-01-05' });
    expect(c.kicker.endsWith('· Level 2 of 3')).toBe(true);
    expect(c.body).toBe('Next review in 3 days.');
    expect(c.actions).toEqual([{ kind: 'practice', label: 'Practice', href: lessonHref(unit, 'hm-1'), variant: 'secondary' }]);
    expect(popoverContent({ ...base, unit, lesson, summary: undefined }).body).toBe('Built. Practice it any time.');
    expect(popoverContent({ ...base, unit, lesson, summary: undefined, nextReview: 'nope' }).body).toBe(
      'Built. Practice it any time.',
    );
    expect(popoverContent({ ...base, unit, lesson, summary: undefined, nextReview: '2026-01-02' }).body).toBe(
      'Next review today.',
    );
    expect(popoverContent({ ...base, unit, lesson, summary: undefined, nextReview: '2026-01-03' }).body).toBe(
      'Next review tomorrow.',
    );
  });

  it('due', () => {
    const unit = unitFor([done('hm-1')], masteryFrom({ 'hm-1': { level: 1, due: true } }));
    const lesson = at(unit, 0);
    const c = popoverContent({ ...base, unit, lesson, summary: undefined, nextReview: '2026-01-05' });
    expect(c.kicker).toBe('Hash Maps · Lesson 1 · Due for review');
    expect(c.body).toBe('This one is fading. A quick review lifts it back up.');
    expect(c.actions).toEqual([{ kind: 'review', label: 'Review now', href: '/review?lesson=hm-1', variant: 'primary' }]);
  });

  it('never uses em or en dashes', () => {
    const unit = unitFor();
    const c = popoverContent({ ...base, unit, lesson: at(unit, 0), summary: undefined });
    expect(JSON.stringify(c)).not.toMatch(/[–—]/);
  });
});

describe('relativeDay', () => {
  it.each([
    ['2026-01-02', 'today'],
    ['2026-01-03', 'tomorrow'],
    ['2026-01-05', 'in 3 days'],
    ['2026-01-15', 'in 13 days'],
    ['2026-01-16', 'in 2 weeks'],
    ['2026-01-22', 'in 3 weeks'],
    ['2025-12-30', 'today'],
  ])('%s is %s', (day, expected) => {
    expect(relativeDay(day, TODAY)).toBe(expected);
  });

  it('crosses a year', () => {
    expect(relativeDay('2027-01-01', '2026-12-31')).toBe('tomorrow');
  });

  it('is null for invalid dates', () => {
    expect(relativeDay('nope', TODAY)).toBeNull();
    expect(relativeDay(TODAY, 'nope')).toBeNull();
    expect(relativeDay('2026-02-30', TODAY)).toBeNull();
  });
});

describe('noNextReview', () => {
  it('is always null', () => {
    expect(noNextReview('hm-1')).toBeNull();
  });
});
