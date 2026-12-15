// @vitest-environment node
import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { RECOVERY_ALPHABET, formatRecoveryCode, normalizeRecoveryCode } from '@/accounts/rules';
import { newRecoveryCode } from './recovery.ts';

// The alphabet, normalizeRecoveryCode, and formatRecoveryCode are tested in src/accounts/rules.test.ts.
// Here we only test that newRecoveryCode builds a code those rules accept, from the bytes it is given.

const FORMAT = /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/;

/** A byte source that returns `bytes` once, whatever size is asked for. */
const fixed = (bytes: number[]) => vi.fn(() => Uint8Array.from(bytes));
const range = (start: number, length = 16) => Array.from({ length }, (_, i) => (start + i) & 255);
const realRandom = (n: number) => crypto.randomBytes(n);

describe('newRecoveryCode with a fixed byte source', () => {
  it('maps each byte to the alphabet by its low 5 bits and groups the 16 characters in fours', () => {
    expect(newRecoveryCode(fixed(range(0)))).toBe('0123-4567-89AB-CDEF');
    expect(newRecoveryCode(fixed(range(16)))).toBe('GHJK-MNPQ-RSTV-WXYZ');
  });

  it('uses every alphabet character, in order, so the mapping matches RECOVERY_ALPHABET exactly', () => {
    const code = newRecoveryCode(fixed(range(0))) + newRecoveryCode(fixed(range(16)));
    expect(code.replace(/-/g, '')).toBe(RECOVERY_ALPHABET);
  });

  it('ignores the top 3 bits of each byte', () => {
    expect(newRecoveryCode(fixed(range(0).map((b) => b | 0xe0)))).toBe('0123-4567-89AB-CDEF');
    expect(newRecoveryCode(fixed(range(32)))).toBe('0123-4567-89AB-CDEF');
    expect(newRecoveryCode(fixed(range(0).map((b) => b + 64)))).toBe('0123-4567-89AB-CDEF');
    expect(newRecoveryCode(fixed(new Array(16).fill(0xff)))).toBe('ZZZZ-ZZZZ-ZZZZ-ZZZZ');
    expect(newRecoveryCode(fixed(new Array(16).fill(0)))).toBe('0000-0000-0000-0000');
  });

  it('asks the byte source for exactly 16 bytes, once', () => {
    const random = fixed(range(0));
    newRecoveryCode(random);
    expect(random).toHaveBeenCalledTimes(1);
    expect(random).toHaveBeenCalledWith(16);
  });

  it('is deterministic: the same bytes always give the same code, different bytes a different one', () => {
    expect(newRecoveryCode(fixed(range(3)))).toBe(newRecoveryCode(fixed(range(3))));
    expect(newRecoveryCode(fixed(range(3)))).not.toBe(newRecoveryCode(fixed(range(4))));
  });

  it('gives a code in the documented format, which normalizeRecoveryCode accepts and round-trips', () => {
    for (const start of [0, 5, 16, 100, 200]) {
      const code = newRecoveryCode(fixed(range(start)));
      expect(code).toMatch(FORMAT);
      const normalized = normalizeRecoveryCode(code);
      expect(normalized).toBe(code.replace(/-/g, ''));
      expect(formatRecoveryCode(normalized!)).toBe(code);
    }
  });

  it('refuses a byte source that returns too few bytes, rather than making a shorter, weaker code', () => {
    expect(() => newRecoveryCode(() => new Uint8Array(15))).toThrow();
    expect(() => newRecoveryCode(() => new Uint8Array(0))).toThrow();
  });
});

describe('newRecoveryCode has no bias', () => {
  it('turns every byte value 0 to 255 into each alphabet character exactly 8 times (32 divides 256)', () => {
    const all = Array.from({ length: 256 }, (_, i) => i);
    const counts = new Map<string, number>();
    for (let i = 0; i < 256; i += 16) {
      const code = newRecoveryCode(fixed(all.slice(i, i + 16))).replace(/-/g, '');
      for (const ch of code) counts.set(ch, (counts.get(ch) ?? 0) + 1);
    }
    expect([...counts.keys()].sort().join('')).toBe([...RECOVERY_ALPHABET].sort().join(''));
    for (const ch of RECOVERY_ALPHABET) expect(counts.get(ch), ch).toBe(8);
  });
});

describe('newRecoveryCode with the real random source', () => {
  it('always matches the format and normalizes cleanly', () => {
    for (let i = 0; i < 500; i++) {
      const code = newRecoveryCode(realRandom);
      expect(code).toMatch(FORMAT);
      expect(normalizeRecoveryCode(code)).toBe(code.replace(/-/g, ''));
    }
  });

  it('never repeats (80 random bits)', () => {
    const codes = new Set(Array.from({ length: 1000 }, () => newRecoveryCode(realRandom)));
    expect(codes.size).toBe(1000);
  });

  it('uses all the alphabet over many codes, so no character is stuck', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) for (const ch of newRecoveryCode(realRandom)) seen.add(ch);
    seen.delete('-');
    expect(seen.size).toBe(32);
  });
});
