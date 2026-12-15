import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Vec3 } from '@/features/path';
import { startIdleHops } from './idle-driver';
import type { IdleInput } from './idle-machine';
import { SWEK_ID } from './stage';
import { createFakeStage } from './testing/fake-stage';

const H: Vec3 = [2, 1, 2];
const A: Vec3 = [0, 1, 3];
const B: Vec3 = [1, 1, 2];
const input: IdleInput = { homeLessonId: 'l3', home: H, targets: [A, B], tops: [H, A, B] };
const flush = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] }));
afterEach(() => vi.useRealTimers());

describe('startIdleHops', () => {
  it('places at home and keeps one timer', () => {
    const stage = createFakeStage();
    startIdleHops(stage, input, { hopMs: 520 });
    expect(stage.calls).toEqual([{ op: 'place', id: SWEK_ID, at: H }]);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('hops out, rests, hops home, and hops again', async () => {
    const stage = createFakeStage();
    startIdleHops(stage, input, { hopMs: 520, random: () => 0.6 });
    await vi.advanceTimersByTimeAsync(3400);
    expect(stage.calls).toHaveLength(2);
    expect(stage.calls[1]).toMatchObject({
      op: 'move',
      to: B,
      opts: { durationMs: 520, height: 0.9, reducedMotion: false },
    });
    stage.settle('done');
    await vi.advanceTimersByTimeAsync(649);
    expect(stage.calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(stage.calls[2]).toMatchObject({ op: 'move', to: H });
    stage.settle('done');
    await flush();
    await vi.advanceTimersByTimeAsync(3399);
    expect(stage.calls).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(1);
    expect(stage.calls).toHaveLength(4);
    expect(stage.calls[3]).toMatchObject({ op: 'move' });
  });

  it('pausing during a move places at home and stays quiet; resume hops after a period', async () => {
    const stage = createFakeStage();
    const hopper = startIdleHops(stage, input, { hopMs: 520, random: () => 0.6 });
    await vi.advanceTimersByTimeAsync(3400);
    hopper.pause('hidden');
    await flush();
    expect(stage.calls.at(-1)).toEqual({ op: 'place', id: SWEK_ID, at: H });
    expect(stage.moving).toBe(false);
    const n = stage.calls.length;
    await vi.advanceTimersByTimeAsync(20000);
    expect(stage.calls).toHaveLength(n);
    expect(vi.getTimerCount()).toBe(0);
    hopper.resume('hidden');
    await vi.advanceTimersByTimeAsync(3399);
    expect(stage.calls).toHaveLength(n);
    await vi.advanceTimersByTimeAsync(1);
    expect(stage.calls).toHaveLength(n + 1);
    expect(stage.calls.at(-1)).toMatchObject({ op: 'move' });
  });

  it('with no targets nothing runs and no timer is left', async () => {
    const stage = createFakeStage();
    startIdleHops(stage, { ...input, targets: [] }, { hopMs: 520 });
    await vi.advanceTimersByTimeAsync(20000);
    expect(stage.calls).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('interact() does not change the timer or the next hop time', async () => {
    const stage = createFakeStage();
    const hopper = startIdleHops(stage, input, { hopMs: 520 });
    await vi.advanceTimersByTimeAsync(1000);
    for (let i = 0; i < 100; i++) hopper.interact();
    expect(vi.getTimerCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(2399);
    expect(stage.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(stage.calls).toHaveLength(2);
  });

  it('a rejected move still rests and hops home', async () => {
    const stage = createFakeStage();
    startIdleHops(stage, input, { hopMs: 520, random: () => 0.6 });
    await vi.advanceTimersByTimeAsync(3400);
    stage.settle('reject');
    await flush();
    await vi.advanceTimersByTimeAsync(650);
    expect(stage.calls[2]).toMatchObject({ op: 'move', to: H });
  });

  it('dispose during a move clears the timer and ignores the late outcome', async () => {
    const stage = createFakeStage();
    const hopper = startIdleHops(stage, input, { hopMs: 520, random: () => 0.6 });
    await vi.advanceTimersByTimeAsync(3400);
    hopper.dispose();
    expect(vi.getTimerCount()).toBe(0);
    const n = stage.calls.length;
    stage.settle('done');
    await vi.advanceTimersByTimeAsync(20000);
    expect(stage.calls).toHaveLength(n);
    expect(vi.getTimerCount()).toBe(0);
  });
});
