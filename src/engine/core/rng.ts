import type { Rng } from './types.ts';

// `^` truncates to 32 bits, and parity with the reference depends on it. Keep the expression as is.
export function rng(x: number, y: number, z: number): Rng {
  let s = (Math.abs((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
