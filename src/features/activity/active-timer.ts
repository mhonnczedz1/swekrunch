export const IDLE_MS = 120000;
export const CHUNK_SECONDS = 60;

/**
 * Counts whole seconds while the page is visible and the last input was within IDLE_MS.
 * Emits when the count reaches 60, and the remainder (1 or more) on hide, on going idle, and on flush.
 */
export function createActiveTimer(deps: { now(): number; emit(seconds: number): void }) {
  let visible = true;
  let lastInput = Number.NEGATIVE_INFINITY;
  let lastTick: number | null = null;
  let carry = 0; // ms toward the next whole second
  let count = 0;

  const flush = () => {
    if (count >= 1) deps.emit(count);
    count = 0;
    carry = 0;
  };
  const active = (at: number) => visible && at - lastInput <= IDLE_MS;

  return {
    input() {
      const at = deps.now();
      if (!active(at)) lastTick = at;
      lastInput = at;
    },
    setVisible(v: boolean) {
      if (v === visible) return;
      visible = v;
      if (!v) flush();
      lastTick = deps.now();
    },
    tick() {
      const at = deps.now();
      const from = lastTick ?? at;
      lastTick = at;
      if (!visible) return;
      // Count only the part of the interval that is within the idle window.
      const until = Math.min(at, lastInput + IDLE_MS);
      const span = Math.max(0, until - from);
      carry += span;
      while (carry >= 1000) {
        carry -= 1000;
        count += 1;
        if (count >= CHUNK_SECONDS) {
          deps.emit(count);
          count = 0;
        }
      }
      if (at - lastInput > IDLE_MS) flush();
    },
    flush,
  };
}
