// @vitest-environment node
import crypto, { timingSafeEqual } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { createHasher } from './hash.ts';
import { TEST_HASH_PARAMS } from '../testing/harness.ts';

// Wrap node:crypto's timingSafeEqual in a spy that still does the real comparison, whichever way the
// implementation imports it (named import or `crypto.timingSafeEqual`). Kept in its own file so the mock
// does not touch the other hash tests.
vi.mock('node:crypto', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:crypto')>();
  const spied = vi.fn(actual.timingSafeEqual);
  return { ...actual, timingSafeEqual: spied, default: { ...actual, timingSafeEqual: spied } };
});

const b64 = (buf: Uint8Array) => Buffer.from(buf).toString('base64').replace(/=+$/, '');

describe('verify compares tags in constant time', () => {
  const hasher = createHasher(TEST_HASH_PARAMS);
  const spy = vi.mocked(timingSafeEqual);

  it('compares the recomputed tag and the stored tag with timingSafeEqual when the secret is right', async () => {
    const stored = await hasher.hash('correct horse battery');
    spy.mockClear();
    expect(await hasher.verify(stored, 'correct horse battery')).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('still makes the comparison when the secret is wrong (no early exit on a mismatch)', async () => {
    const stored = await hasher.hash('correct horse battery');
    spy.mockClear();
    expect(await hasher.verify(stored, 'correct horse batterz')).toBe(false);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('only ever passes two buffers of equal length (timingSafeEqual throws otherwise)', async () => {
    const salt = crypto.randomBytes(16);
    for (const tagLength of [16, 24, 32, 64]) {
      const tag = crypto.argon2Sync('argon2id', {
        message: Buffer.from('s3cret-secret'),
        nonce: salt,
        memory: 1024,
        passes: 1,
        parallelism: 1,
        tagLength,
      });
      const stored = `$argon2id$v=19$m=1024,t=1,p=1$${b64(salt)}$${b64(tag)}`;
      spy.mockClear();
      expect(await hasher.verify(stored, 's3cret-secret'), `tag ${tagLength}`).toBe(true);
      expect(spy).toHaveBeenCalledTimes(1);
      const [a, b] = spy.mock.calls[0]!;
      expect(a.byteLength).toBe(tagLength);
      expect(b.byteLength).toBe(tagLength);
    }
  });

  it('does not reach the comparison for a malformed string, and does not throw', async () => {
    spy.mockClear();
    expect(await hasher.verify('not-a-phc', 'x')).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });
});
