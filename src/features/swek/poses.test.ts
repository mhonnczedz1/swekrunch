// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { THEMES, render } from '@/engine';
import { FIXTURES } from '@/engine/testing/fixtures';
import { islandScene } from '@/features/path';
import type { BuildingState, PathUnit } from '@/features/path';
import { makeUnit } from '@/features/path/testing/fixtures';
import { FEEDBACK_PAD, FEEDBACK_U, LAND_DROP, feedbackScene, finishPose, playLanding } from './poses';
import { SWEK_ID } from './stage';
import { createFakeStage } from './testing/fake-stage';

const built = (level: 1 | 2 | 3): BuildingState => ({ kind: 'built', level, due: false });
const hashMaps = (): PathUnit =>
  makeUnit([['hm-1', built(2)], ['hm-2', built(1)], ['hm-3', built(1)]], { id: 'hash-maps', title: 'Hash Maps', index: 2 });

describe('feedbackScene', () => {
  it('right: a learned block with the robot on top', () => {
    expect(feedbackScene('right')).toEqual({
      items: [{ x: 0, y: 0, z: 0, t: 'learned' }, { x: 0, y: 0, z: 1, t: 'robot' }],
      u: 26,
      pad: 0.25,
    });
    expect([FEEDBACK_U, FEEDBACK_PAD, LAND_DROP]).toEqual([26, 0.25, 1.5]);
  });
  it('wrong: a lot block', () => {
    expect(feedbackScene('wrong').items[0]).toEqual({ x: 0, y: 0, z: 0, t: 'lot' });
  });
  it('returns a fresh object each call', () => {
    const a = feedbackScene('right');
    const b = feedbackScene('right');
    expect(a).not.toBe(b);
    expect(a.items).not.toBe(b.items);
  });
});

describe('finishPose', () => {
  for (const theme of ['light', 'dark'] as const) {
    it(`gives the third lesson's spot, drop, and rise IDs (${theme})`, () => {
      const island = islandScene(hashMaps(), theme, { u: 40, pad: 0.4 });
      const pose = finishPose(island, 'hm-3');
      expect(pose.unitId).toBe('hash-maps');
      expect(pose.lessonId).toBe('hm-3');
      expect(pose.at).toEqual([2, 1, 2]);
      expect(pose.from).toEqual([2, 1, 3.5]);
      expect(pose.riseIds).toEqual(['b:hm-3:1']);
      expect(pose.scene).toBe(island.scene);
      expect(pose.scene.u).toBe(40);
    });
  }
  it('throws for an unknown lesson', () => {
    const island = islandScene(hashMaps(), 'light');
    expect(() => finishPose(island, 'nope')).toThrow('Lesson "nope" is not on unit "hash-maps"');
  });
});

describe('playLanding', () => {
  const pose = { at: [2, 1, 2], from: [2, 1, 3.5] } as const;
  it('places at from, then moves straight down to at', async () => {
    const stage = createFakeStage();
    const done = playLanding(stage, pose, { durationMs: 240, reducedMotion: false });
    expect(stage.calls).toEqual([
      { op: 'place', id: SWEK_ID, at: pose.from },
      { op: 'move', id: SWEK_ID, to: pose.at, opts: { durationMs: 240, height: 0, reducedMotion: false } },
    ]);
    stage.settle('done');
    await expect(done).resolves.toBe('done');
    expect(stage.at(SWEK_ID)).toEqual(pose.at);
  });
  it('with reduced motion only places at the spot', async () => {
    const stage = createFakeStage();
    await expect(playLanding(stage, pose, { durationMs: 240, reducedMotion: true })).resolves.toBe('done');
    expect(stage.calls).toEqual([{ op: 'place', id: SWEK_ID, at: pose.at }]);
  });
});

describe('fake stage', () => {
  it('a place during a pending move interrupts it', async () => {
    const stage = createFakeStage();
    stage.placeActor(SWEK_ID, [0, 0, 0]);
    const move = stage.moveActor(SWEK_ID, [1, 0, 0], { durationMs: 100 });
    expect(stage.moving).toBe(true);
    stage.placeActor(SWEK_ID, [2, 0, 0]);
    await expect(move).resolves.toBe('interrupted');
    expect(stage.moving).toBe(false);
    expect(stage.at(SWEK_ID)).toEqual([2, 0, 0]);
  });
  it('a second move interrupts the first, and settle reject rejects', async () => {
    const stage = createFakeStage();
    const first = stage.moveActor(SWEK_ID, [1, 0, 0], { durationMs: 100 });
    const second = stage.moveActor(SWEK_ID, [2, 0, 0], { durationMs: 100 });
    await expect(first).resolves.toBe('interrupted');
    stage.settle('reject');
    await expect(second).rejects.toThrow();
  });
});

describe('feedbackScene against the engine fixtures', () => {
  const fixture = (name: string) => FIXTURES.find((f) => f.name === name)!;
  it.each([['right', 'feedback-right'], ['wrong', 'feedback-wrong']] as const)('%s renders like %s', (outcome, name) => {
    for (const t of ['light', 'dark'] as const) {
      const theme = THEMES[t];
      const ours = render(feedbackScene(outcome), theme);
      const theirs = render(fixture(name).build({ port: theme, ref: theme }).scene, theme);
      expect(ours.viewBoxAttr).toBe(theirs.viewBoxAttr);
      expect(ours.markup).toBe(theirs.markup);
    }
  });
});
