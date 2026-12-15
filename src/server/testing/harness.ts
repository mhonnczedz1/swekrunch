// Test-only support for the server tests. Never imported by app code.
import { createHash } from 'node:crypto';

/** Cheap argon2id settings (1 MiB, one pass) so tests stay fast. Same shape as `HashParams`. */
export const TEST_HASH_PARAMS = { memoryKiB: 1024, passes: 1, parallelism: 1, tagLength: 32 } as const;

/** A fixed 32-byte key. The same `seed` always gives the same key; different seeds give different keys. */
export function TEST_KEY(seed = 0): Uint8Array {
  return new Uint8Array(createHash('sha256').update(`swekrunch-test-key:${seed}`).digest());
}
