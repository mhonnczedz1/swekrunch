// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { CHUNK_SECONDS, IDLE_MS, createActiveTimer } from './active-timer';

/** A fake clock. `run(seconds, everyInput)` ticks once per second, with input every `everyInput` seconds. */
function setup() {
  let t = 0;
  const emitted: number[] = [];
  const timer = createActiveTimer({ now: () => t, emit: (s) => emitted.push(s) });
  const run = (seconds: number, everyInput = 0) => {
    for (let i = 1; i <= seconds; i++) {
      t += 1000;
      if (everyInput > 0 && i % everyInput === 0) timer.input();
      timer.tick();
    }
  };
  return { timer, emitted, run, advance: (ms: number) => void (t += ms) };
}

describe('active timer constants', () => {
  test('idle after 2 minutes, emits in chunks of 60 seconds', () => {
    expect(IDLE_MS).toBe(120000);
    expect(CHUNK_SECONDS).toBe(60);
  });
});

describe('createActiveTimer', () => {
  test('90 s visible with input every 10 s emits 60, then flush emits 30', () => {
    const { timer, emitted, run } = setup();
    timer.input();
    run(90, 10);
    expect(emitted).toEqual([60]);
    timer.flush();
    expect(emitted).toEqual([60, 30]);
  });

  test('flushing again emits nothing more', () => {
    const { timer, emitted, run } = setup();
    timer.input();
    run(90, 10);
    timer.flush();
    timer.flush();
    expect(emitted).toEqual([60, 30]);
  });

  test('200 s with no input after the first emits 60, then 60 at idle, and nothing after', () => {
    const { timer, emitted, run } = setup();
    timer.input();
    run(200);
    expect(emitted).toEqual([60, 60]);
    timer.flush();
    expect(emitted).toEqual([60, 60]);
  });

  test('input after going idle starts counting again', () => {
    const { timer, emitted, run } = setup();
    timer.input();
    run(200);
    timer.input();
    run(5, 1);
    timer.flush();
    expect(emitted).toEqual([60, 60, 5]);
  });

  test('hidden time is not counted, and hiding flushes the remainder', () => {
    const { timer, emitted, run } = setup();
    timer.input();
    run(30, 5);
    timer.setVisible(false);
    expect(emitted).toEqual([30]);
    run(100); // ticks while hidden count nothing
    timer.setVisible(true);
    timer.input();
    run(10, 5);
    timer.flush();
    expect(emitted).toEqual([30, 10]);
  });

  test('hiding with nothing counted emits nothing', () => {
    const { timer, emitted } = setup();
    timer.input();
    timer.setVisible(false);
    timer.setVisible(true);
    timer.flush();
    expect(emitted).toEqual([]);
  });

  test('flush on a fresh timer emits nothing', () => {
    const { timer, emitted } = setup();
    timer.flush();
    expect(emitted).toEqual([]);
  });

  test('a long active stretch emits full chunks of 60, then the remainder', () => {
    const { timer, emitted, run } = setup();
    timer.input();
    run(150, 10);
    timer.flush();
    expect(emitted).toEqual([60, 60, 30]);
  });

  test('every emitted value is a whole number from 1 to 60, whatever the mix of events', () => {
    const { timer, emitted, run, advance } = setup();
    let seed = 12345;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    let visible = true;
    for (let i = 0; i < 3000; i++) {
      const r = rand();
      if (r < 0.05) timer.input();
      else if (r < 0.07) {
        visible = !visible;
        timer.setVisible(visible);
      } else if (r < 0.1) advance(Math.floor(rand() * 300_000));
      else if (r < 0.12) timer.flush();
      else {
        run(1);
      }
    }
    timer.flush();
    expect(emitted.length).toBeGreaterThan(0);
    for (const s of emitted) {
      expect(Number.isInteger(s)).toBe(true);
      expect(s).toBeGreaterThanOrEqual(1);
      expect(s).toBeLessThanOrEqual(60);
    }
  });
});
