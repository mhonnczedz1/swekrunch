// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { ev, resetFixtures } from '@/store/testing/fixtures';
import { bannerLines, buildingLabel, unitCaption } from './labels';
import { buildPathModel } from './model';
import type { BuildingState, PathCourse, PathLesson } from './model';
import { fixtureContent, lessonsFixture, makeUnit, masteryFrom } from './testing/fixtures';

beforeEach(resetFixtures);

const BANNED = /lock|unlock|up soon|test out/i;

const course = (built: number): PathCourse => ({
  id: 'ds',
  title: 'Data Structures',
  number: 1,
  of: 2,
  built,
  total: 14,
  units: [],
});

const lesson = (state: BuildingState): PathLesson => ({ id: 'arr-3', title: 'Prefix sums', state });

describe('bannerLines', () => {
  it('reads Course n of count, the title, and built of total', () => {
    expect(bannerLines(course(8))).toEqual(['Course 1 of 2', 'Data Structures', '8 of 14 built']);
  });

  it('always shows the count, even at 0', () => {
    expect(bannerLines(course(0))[2]).toBe('0 of 14 built');
  });

  it('uses the course number and count', () => {
    expect(bannerLines({ ...course(3), number: 4, of: 7, title: 'Core Patterns', total: 6 })).toEqual([
      'Course 4 of 7',
      'Core Patterns',
      '3 of 6 built',
    ]);
  });
});

describe('unitCaption', () => {
  it('says "You are here" on the here unit', () => {
    expect(unitCaption(makeUnit([['a', { kind: 'not-started' }]], { here: true }))).toBe('You are here');
  });

  it('says built of total on other units', () => {
    const unit = makeUnit([
      ['a', { kind: 'built', level: 1, due: false }],
      ['b', { kind: 'built', level: 2, due: true }],
      ['c', { kind: 'in-progress' }],
    ]);
    expect(unitCaption(unit)).toBe('2 of 3 built');
  });

  it('counts 0 of n', () => {
    expect(unitCaption(makeUnit([['a', { kind: 'not-started' }], ['b', { kind: 'not-started' }]]))).toBe('0 of 2 built');
  });
});

describe('buildingLabel', () => {
  it('names each state', () => {
    expect(buildingLabel(lesson({ kind: 'not-started' }))).toBe('Prefix sums: not started');
    expect(buildingLabel(lesson({ kind: 'in-progress' }))).toBe('Prefix sums: in progress');
    expect(buildingLabel(lesson({ kind: 'built', level: 2, due: false }))).toBe('Prefix sums: level 2 of 3');
    expect(buildingLabel(lesson({ kind: 'built', level: 3, due: false }))).toBe('Prefix sums: level 3 of 3');
  });

  it('adds ", due for review" when due, keeping the level', () => {
    expect(buildingLabel(lesson({ kind: 'built', level: 1, due: true }))).toBe('Prefix sums: level 1 of 3, due for review');
  });

  it('keeps a long title whole', () => {
    const title = 'A'.repeat(64);
    expect(buildingLabel({ id: 'x', title, state: { kind: 'in-progress' } })).toBe(`${title}: in progress`);
  });
});

describe('copy', () => {
  it('has no lock, unlock, up soon, or test out wording in any string', () => {
    const events = [ev('lesson.done', { lesson: 'hm-1' }), ev('lesson.done', { lesson: 'hm-2' }), ev('lesson.step', { lesson: 'hm-3', stepId: 's1', stepKind: 'read' })];
    const model = buildPathModel(fixtureContent(), {
      lessons: lessonsFixture(events),
      mastery: masteryFrom({ 'hm-1': { level: 3, due: true }, 'hm-2': { level: 2 } }),
    });
    const strings = [
      ...model.courses.flatMap((c) => bannerLines(c)),
      ...model.units.flatMap((u) => [unitCaption(u), ...u.lessons.map(buildingLabel)]),
    ];
    expect(strings.length).toBeGreaterThan(30);
    for (const text of strings) expect(text).not.toMatch(BANNED);
    // Sanity: the model above really covers due, level 2, in-progress, and not-started.
    expect(strings.some((s) => s.endsWith('due for review'))).toBe(true);
    expect(strings.some((s) => s.endsWith('in progress'))).toBe(true);
  });
});
