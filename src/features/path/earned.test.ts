// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { ev, resetFixtures } from '@/store/testing/fixtures';
import { SEEN_KEY, earnedIds, parseSeen, snapshotOf } from './earned';
import type { SeenSnapshot } from './earned';
import { islandScene } from './island-scene';
import { buildPathModel } from './model';
import type { Level, PathModel } from './model';
import { fixtureContent, lessonsFixture, masteryFrom } from './testing/fixtures';

beforeEach(resetFixtures);

const DS_LESSONS = ['arr-1', 'arr-2', 'arr-3', 'bo-1', 'bo-2', 'bo-3', 'hm-1', 'hm-2', 'hm-3', 'tr-1', 'tr-2', 'tr-3', 'gr-1', 'gr-2'];

/** A model where each lesson in `levels` is built at that level, and nothing else is. */
function modelWith(levels: Record<string, Level>): PathModel {
  const events = Object.keys(levels).map((lesson) => ev('lesson.done', { lesson }));
  const mastery = masteryFrom(Object.fromEntries(Object.entries(levels).map(([id, level]) => [id, { level }])));
  return buildPathModel(fixtureContent(), { lessons: lessonsFixture(events), mastery });
}

const scenesOf = (model: PathModel, theme: 'light' | 'dark' = 'light') => model.units.map((u) => islandScene(u, theme));

const seen = (floors: Record<string, number>, raised: string[] = []): SeenSnapshot => ({ v: 1, floors, raised });

const dsAllBuilt = (): Record<string, Level> => Object.fromEntries(DS_LESSONS.map((id) => [id, 1 as Level]));

describe('SEEN_KEY', () => {
  it('is the extension meta key', () => {
    expect(SEEN_KEY).toBe('ext.path-home.seen');
  });
});

describe('parseSeen', () => {
  it.each([
    ['null', null],
    ['an empty string', ''],
    ['text that is not JSON', 'nope'],
    ['JSON null', 'null'],
    ['a JSON array', '[]'],
    ['version 2', '{"v":2,"floors":{},"raised":[]}'],
    ['no version', '{"floors":{},"raised":[]}'],
    ['floors with a string value', '{"v":1,"floors":{"a":"2"},"raised":[]}'],
    ['floors that is an array', '{"v":1,"floors":[],"raised":[]}'],
    ['floors with a negative value', '{"v":1,"floors":{"a":-1},"raised":[]}'],
    ['floors with a fractional value', '{"v":1,"floors":{"a":1.5},"raised":[]}'],
    ['floors with an infinite value', '{"v":1,"floors":{"a":1e999},"raised":[]}'],
    ['raised with a number', '{"v":1,"floors":{},"raised":[1]}'],
    ['no raised list', '{"v":1,"floors":{}}'],
  ])('gives null for %s', (_name, raw) => {
    expect(parseSeen(raw)).toBeNull();
  });

  it('reads a good snapshot', () => {
    expect(parseSeen('{"v":1,"floors":{"hm-1":2,"hm-2":0},"raised":["ds"]}')).toEqual({ v: 1, floors: { 'hm-1': 2, 'hm-2': 0 }, raised: ['ds'] });
  });

  it('round-trips snapshotOf', () => {
    const model = modelWith({ 'hm-1': 2, 'hm-2': 3 });
    expect(parseSeen(JSON.stringify(snapshotOf(model)))).toEqual(snapshotOf(model));
  });
});

describe('snapshotOf', () => {
  it('records 0 for every drawn lesson when nothing is built', () => {
    const snapshot = snapshotOf(modelWith({}));
    expect(snapshot.v).toBe(1);
    expect(snapshot.raised).toEqual([]);
    expect(Object.keys(snapshot.floors)).toHaveLength(20);
    expect(Object.values(snapshot.floors).every((n) => n === 0)).toBe(true);
  });

  it('records the built level, and 0 for in progress and not started', () => {
    const events = [ev('lesson.done', { lesson: 'hm-1' }), ev('lesson.step', { lesson: 'hm-2', stepId: 's1', stepKind: 'read' })];
    const model = buildPathModel(fixtureContent(), {
      lessons: lessonsFixture(events),
      mastery: masteryFrom({ 'hm-1': { level: 3, due: true } }),
    });
    const { floors } = snapshotOf(model);
    expect(floors['hm-1']).toBe(3);
    expect(floors['hm-2']).toBe(0);
    expect(floors['hm-3']).toBe(0);
  });

  it('lists the courses whose landmark is raised', () => {
    expect(snapshotOf(modelWith(dsAllBuilt())).raised).toEqual(['ds']);
    expect(snapshotOf(modelWith({ ...dsAllBuilt(), 'tp-1': 1 })).raised).toEqual(['ds']);
  });
});

describe('earnedIds', () => {
  it('is empty on the first visit (no snapshot)', () => {
    const model = modelWith({ 'hm-1': 2 });
    expect(earnedIds(null, model, scenesOf(model)).size).toBe(0);
  });

  it('is empty when nothing changed', () => {
    const model = modelWith({ 'hm-1': 2, 'arr-1': 3 });
    expect(earnedIds(snapshotOf(model), model, scenesOf(model)).size).toBe(0);
  });

  it('gives the new floor when a lesson goes from level 1 to 2', () => {
    const before = modelWith({ 'hm-1': 1 });
    const after = modelWith({ 'hm-1': 2 });
    const result = earnedIds(snapshotOf(before), after, scenesOf(after));
    expect([...result]).toEqual([['hash-maps', ['b:hm-1:2']]]);
  });

  it('gives the first floor when a lesson goes from not built to level 1', () => {
    const before = modelWith({});
    const after = modelWith({ 'hm-1': 1 });
    expect([...earnedIds(snapshotOf(before), after, scenesOf(after))]).toEqual([['hash-maps', ['b:hm-1:1']]]);
  });

  it('gives every new floor, bottom first, when a lesson jumps from 0 to 3', () => {
    const after = modelWith({ 'hm-1': 3 });
    expect(earnedIds(snapshotOf(modelWith({})), after, scenesOf(after)).get('hash-maps')).toEqual(['b:hm-1:1', 'b:hm-1:2', 'b:hm-1:3']);
  });

  it('lists two lessons on one unit in lesson order', () => {
    const before = modelWith({});
    const after = modelWith({ 'hm-3': 1, 'hm-1': 2 });
    expect(earnedIds(snapshotOf(before), after, scenesOf(after)).get('hash-maps')).toEqual(['b:hm-1:1', 'b:hm-1:2', 'b:hm-3:1']);
  });

  it('keeps one entry per unit and leaves out units with nothing new', () => {
    const before = modelWith({});
    const after = modelWith({ 'arr-2': 1, 'tp-1': 2 });
    const result = earnedIds(snapshotOf(before), after, scenesOf(after));
    expect([...result.keys()]).toEqual(['arrays', 'two-pointers']);
    expect(result.get('arrays')).toEqual(['b:arr-2:1']);
    expect(result.get('two-pointers')).toEqual(['b:tp-1:1', 'b:tp-1:2']);
  });

  it('gives the same ids in dark mode', () => {
    const after = modelWith({ 'hm-1': 2 });
    const before = snapshotOf(modelWith({ 'hm-1': 1 }));
    expect(earnedIds(before, after, scenesOf(after, 'dark'))).toEqual(earnedIds(before, after, scenesOf(after, 'light')));
  });

  it('treats a lesson missing from the snapshot as 0 floors', () => {
    const after = modelWith({ 'hm-1': 2 });
    expect(earnedIds(seen({}), after, scenesOf(after)).get('hash-maps')).toEqual(['b:hm-1:1', 'b:hm-1:2']);
  });

  it('does not rise a building that is only in progress or not started', () => {
    const events = [ev('lesson.step', { lesson: 'hm-1', stepId: 's1', stepKind: 'read' })];
    const model = buildPathModel(fixtureContent(), { lessons: lessonsFixture(events), mastery: masteryFrom({}) });
    expect(earnedIds(snapshotOf(modelWith({})), model, scenesOf(model)).size).toBe(0);
  });

  // Review focus 3: a bad or stale snapshot.
  it('ignores a snapshot with higher floors than now (after a reset), and snapshotOf records the lower number', () => {
    const model = modelWith({ 'hm-1': 1 });
    expect(earnedIds(seen({ 'hm-1': 3, 'hm-2': 2 }), model, scenesOf(model)).size).toBe(0);
    expect(snapshotOf(model).floors['hm-1']).toBe(1);
    expect(snapshotOf(model).floors['hm-2']).toBe(0);
  });

  it('only rises floors above the old snapshot after a partial reset', () => {
    const model = modelWith({ 'hm-1': 2, 'hm-2': 1 });
    const result = earnedIds(seen({ 'hm-1': 3, 'hm-2': 0 }), model, scenesOf(model));
    expect(result.get('hash-maps')).toEqual(['b:hm-2:1']);
  });

  it('ignores a lesson in the snapshot that is no longer in the content', () => {
    const model = modelWith({ 'hm-1': 2 });
    const result = earnedIds(seen({ 'ghost-1': 2, 'hm-1': 1 }), model, scenesOf(model));
    expect([...result]).toEqual([['hash-maps', ['b:hm-1:2']]]);
  });

  it('does not throw on a snapshot naming a course that is not drawn', () => {
    const model = modelWith({ 'hm-1': 1 });
    expect(() => earnedIds(seen({ 'hm-1': 1 }, ['gone']), model, scenesOf(model))).not.toThrow();
    expect(earnedIds(seen({ 'hm-1': 1 }, ['gone']), model, scenesOf(model)).size).toBe(0);
  });

  describe('landmarks', () => {
    const LANDMARK_IDS = ['lm:ds:1', 'lm:ds:2', 'lm:ds:3', 'lm:ds:4', 'lm:ds:flag'];

    it('adds the landmark ids once when its course completes', () => {
      const after = modelWith(dsAllBuilt());
      const result = earnedIds(seen(snapshotOf(after).floors, []), after, scenesOf(after));
      expect([...result]).toEqual([['graphs', LANDMARK_IDS]]);
    });

    it('adds nothing when the snapshot already lists the course as raised', () => {
      const after = modelWith(dsAllBuilt());
      expect(earnedIds(snapshotOf(after), after, scenesOf(after)).size).toBe(0);
    });

    it('adds the landmark after the lesson floors when the last lesson completes the course', () => {
      const almost = modelWith(Object.fromEntries(DS_LESSONS.filter((id) => id !== 'gr-2').map((id) => [id, 1 as Level])));
      const after = modelWith(dsAllBuilt());
      const result = earnedIds(snapshotOf(almost), after, scenesOf(after));
      expect(result.get('graphs')).toEqual(['b:gr-2:1', ...LANDMARK_IDS]);
      expect(result.size).toBe(1);
    });

    it('does not rise a planned landmark', () => {
      const after = modelWith({ 'gr-1': 1 });
      expect(earnedIds(snapshotOf(modelWith({})), after, scenesOf(after)).get('graphs')).toEqual(['b:gr-1:1']);
    });
  });
});
