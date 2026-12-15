// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { COMMON_PASSWORDS, isCommonPassword } from './common-passwords.ts';

// Sample entries below were checked against the public SecLists Passwords/Common-Credentials lists
// (10k-most-common.txt, xato-net-10-million-passwords-10000.txt, Pwdb_top-10000.txt, and
// darkweb2017_top-10000.txt): each is present in all four after the 10 to 128 character filter.
// 'password123' (the task's example) is in the last three but NOT in 10k-most-common.txt, so the
// list must come from one of those, or have it added.
const KNOWN_COMMON = ['qwertyuiop', '1234567890', '1q2w3e4r5t', 'basketball', 'playstation', 'washington', 'christopher'];

describe('isCommonPassword', () => {
  it('matches the examples from the task: Password123 and qwertyuiop', () => {
    expect(isCommonPassword('Password123')).toBe(true);
    expect(isCommonPassword('qwertyuiop')).toBe(true);
  });

  it.each(KNOWN_COMMON)('matches the real list entry %s', (pw) => {
    expect(isCommonPassword(pw)).toBe(true);
  });

  it('compares in lowercase, so any casing of a listed password is caught', () => {
    for (const pw of ['QWERTYUIOP', 'QwErTyUiOp', 'qwertyUIOP', 'PASSWORD123', 'pAsSwOrD123', 'Basketball', 'PlayStation']) {
      expect(isCommonPassword(pw), pw).toBe(true);
    }
  });

  it('is false for a random 16-character string and for ordinary strong passwords', () => {
    expect(isCommonPassword('xk7mq2vb9tzr4hwn')).toBe(false);
    expect(isCommonPassword('zq8-Vexil-77-lantern')).toBe(false);
    expect(isCommonPassword('correct horse battery staple')).toBe(false);
    expect(isCommonPassword('SwekRunch-2026')).toBe(false);
  });

  it('is false for a random string made fresh each run', () => {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    const random = Array.from({ length: 16 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    expect(isCommonPassword(random)).toBe(false);
  });

  it('is false for the empty string', () => {
    expect(isCommonPassword('')).toBe(false);
  });

  it('does not trim or otherwise loosen the match: spaces and extra characters make it a different password', () => {
    expect(isCommonPassword(' qwertyuiop')).toBe(false);
    expect(isCommonPassword('qwertyuiop ')).toBe(false);
    expect(isCommonPassword('qwerty uiop')).toBe(false);
    expect(isCommonPassword('qwertyuiop!')).toBe(false);
    expect(isCommonPassword('!qwertyuiop')).toBe(false);
    expect(isCommonPassword('qwertyuio')).toBe(false);
  });

  it('is exact, not a substring or prefix match', () => {
    expect(isCommonPassword('qwertyuiopasdf')).toBe(false);
    expect(isCommonPassword('myqwertyuiop')).toBe(false);
  });

  it('does not list passwords shorter than 10 characters, since the length rule already rejects them', () => {
    for (const short of ['password', '123456', 'qwerty', '12345678', 'letmein', 'dragon', 'abc123']) {
      expect(isCommonPassword(short), short).toBe(false);
    }
  });

  it('copes with very long input and regex or prototype-looking strings without throwing', () => {
    expect(isCommonPassword('a'.repeat(100_000))).toBe(false);
    expect(isCommonPassword('.*.*.*.*.*.*')).toBe(false);
    expect(isCommonPassword('__proto__')).toBe(false);
    expect(isCommonPassword('constructor')).toBe(false);
    expect(isCommonPassword('hasOwnProperty')).toBe(false);
    expect(isCommonPassword('\u{1f600}'.repeat(12))).toBe(false);
  });
});

describe('COMMON_PASSWORDS', () => {
  it('is a Set with a plausible size after filtering a top-10,000 list to 10 to 128 characters', () => {
    expect(COMMON_PASSWORDS).toBeInstanceOf(Set);
    // The smallest source option (10k-most-common.txt) leaves 51 entries; the other top-10,000 lists leave under 1,000.
    expect(COMMON_PASSWORDS.size).toBeGreaterThanOrEqual(40);
    expect(COMMON_PASSWORDS.size).toBeLessThanOrEqual(10_000);
  });

  it('holds only entries of 10 to 128 characters', () => {
    const bad = [...COMMON_PASSWORDS].filter((e) => {
      const n = [...e].length;
      return n < 10 || n > 128;
    });
    expect(bad).toEqual([]);
  });

  it('holds only lowercase, untrimmed strings, so the lowercase lookup can find them', () => {
    for (const e of COMMON_PASSWORDS) {
      expect(typeof e).toBe('string');
      expect(e, e).toBe(e.toLowerCase());
      expect(e, e).toBe(e.trim());
      expect(e, e).not.toMatch(/[\r\n\0]/);
    }
  });

  it('is what isCommonPassword reads: every entry is found, in lowercase and in uppercase', () => {
    for (const e of COMMON_PASSWORDS) {
      expect(isCommonPassword(e), e).toBe(true);
      const upper = e.toUpperCase();
      if (upper.toLowerCase() === e) expect(isCommonPassword(upper), upper).toBe(true);
    }
  });

  it('contains the task example in lowercase only', () => {
    expect(COMMON_PASSWORDS.has('password123')).toBe(true);
    expect(COMMON_PASSWORDS.has('qwertyuiop')).toBe(true);
    expect(COMMON_PASSWORDS.has('Password123')).toBe(false);
  });
});

describe('common-passwords.ts header', () => {
  const src = fs.readFileSync(path.join(import.meta.dirname, 'common-passwords.ts'), 'utf8');
  const header = src.slice(0, 1500);

  it('opens with a comment naming the source, its license, and the filter used', () => {
    expect(src.trimStart().startsWith('//') || src.trimStart().startsWith('/*')).toBe(true);
    expect(header).toMatch(/SecLists/);
    expect(header).toMatch(/MIT/);
    expect(header).toMatch(/128/);
    expect(header).toMatch(/lowercase/i);
  });

  it('imports nothing from Node, so it bundles anywhere on the server', () => {
    expect(src).not.toMatch(/from\s+['"]node:/);
  });
});
