import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  PASSWORD,
  RECOVERY_ALPHABET,
  USERNAME,
  formatRecoveryCode,
  normalizePassword,
  normalizeRecoveryCode,
  normalizeUsername,
  passwordProblem,
  usernameProblem,
} from './rules.ts';

describe('constants', () => {
  it('pins the username and password limits from the spec', () => {
    expect(USERNAME.min).toBe(3);
    expect(USERNAME.max).toBe(24);
    expect(USERNAME.pattern.test('abc_-09')).toBe(true);
    expect(USERNAME.pattern.test('Abc')).toBe(false);
    expect(USERNAME.pattern.test('a b')).toBe(false);
    expect(USERNAME.pattern.test('')).toBe(false);
    expect(PASSWORD).toEqual({ min: 10, max: 128 });
  });

  it('uses the Crockford base32 alphabet without I, L, O, and U', () => {
    expect(RECOVERY_ALPHABET).toBe('0123456789ABCDEFGHJKMNPQRSTVWXYZ');
    expect(RECOVERY_ALPHABET).toHaveLength(32);
    expect(new Set(RECOVERY_ALPHABET).size).toBe(32);
    for (const ch of 'ILOU') expect(RECOVERY_ALPHABET).not.toContain(ch);
  });
});

describe('normalizeUsername', () => {
  it('trims and lowercases', () => {
    expect(normalizeUsername('  Mhonn_1 ')).toBe('mhonn_1');
    expect(normalizeUsername('ABC')).toBe('abc');
  });

  it('trims every kind of surrounding whitespace, including tabs, newlines, and non-breaking spaces', () => {
    expect(normalizeUsername('\t\n abc\u00a0\r\n')).toBe('abc');
  });

  it('leaves inner whitespace alone so the character rule can reject it', () => {
    expect(normalizeUsername(' a B ')).toBe('a b');
  });

  it('is idempotent', () => {
    const once = normalizeUsername('  MiXed-Case_9 ');
    expect(normalizeUsername(once)).toBe(once);
  });

  it('does not strip non-ASCII letters, so they fail the character rule later', () => {
    expect(usernameProblem(normalizeUsername('\u00c9COLE'))).toBe('characters');
    expect(usernameProblem(normalizeUsername('\u0130STANBUL'))).toBe('characters');
  });
});

describe('usernameProblem', () => {
  it('gives length for names that are too short or too long', () => {
    expect(usernameProblem('ab')).toBe('length');
    expect(usernameProblem('a')).toBe('length');
    expect(usernameProblem('')).toBe('length');
    expect(usernameProblem('a'.repeat(25))).toBe('length');
    expect(usernameProblem('a'.repeat(200))).toBe('length');
  });

  it('accepts the boundaries: exactly 3 and exactly 24 characters', () => {
    expect(usernameProblem('abc')).toBeNull();
    expect(usernameProblem('a'.repeat(24))).toBeNull();
  });

  it('gives characters for anything outside a-z, 0-9, underscore, and dash', () => {
    expect(usernameProblem('a b')).toBe('characters');
    expect(usernameProblem('\u00e9-name')).toBe('characters');
    expect(usernameProblem('a.b')).toBe('characters');
    expect(usernameProblem('a@b')).toBe('characters');
    expect(usernameProblem('abc!')).toBe('characters');
    expect(usernameProblem('ab\u200bc')).toBe('characters');
    expect(usernameProblem('ab\u00a0c')).toBe('characters');
    expect(usernameProblem('abc\n')).toBe('characters');
    expect(usernameProblem('\u540d\u524d\u540d\u524d')).toBe('characters');
  });

  it('accepts digits, underscores, and dashes anywhere', () => {
    expect(usernameProblem('a-b_c9')).toBeNull();
    expect(usernameProblem('---')).toBeNull();
    expect(usernameProblem('___')).toBeNull();
    expect(usernameProblem('123')).toBeNull();
  });

  it('works on the normalized form of a typed name', () => {
    expect(usernameProblem(normalizeUsername('  Mhonn_1 '))).toBeNull();
    expect(usernameProblem(normalizeUsername('  A '))).toBe('length');
    expect(usernameProblem(normalizeUsername(` ${'X'.repeat(24)} `))).toBeNull();
    expect(usernameProblem(normalizeUsername(` ${'X'.repeat(25)} `))).toBe('length');
  });
});

describe('normalizePassword', () => {
  it('composes a decomposed accent into one NFC character', () => {
    expect(normalizePassword('e\u0301')).toBe('\u00e9');
    expect(normalizePassword('\u00e9')).toBe('\u00e9');
  });

  it('gives two spellings of the same password the same value', () => {
    expect(normalizePassword('cafe\u0301-password')).toBe(normalizePassword('caf\u00e9-password'));
  });

  it('does not trim, change case, or touch spaces', () => {
    expect(normalizePassword('  Pass Word  ')).toBe('  Pass Word  ');
  });

  it('is idempotent', () => {
    const once = normalizePassword('a\u030a\u0308b');
    expect(normalizePassword(once)).toBe(once);
  });
});

describe('passwordProblem', () => {
  it('counts code points, not UTF-16 units: nine emoji plus one letter is 10 and passes', () => {
    const pw = '\u{1f600}'.repeat(9) + 'a';
    expect(pw.length).toBe(19);
    expect(passwordProblem(pw)).toBeNull();
  });

  it('rejects nine emoji, which is 18 UTF-16 units but only 9 code points', () => {
    const pw = '\u{1f600}'.repeat(9);
    expect(pw.length).toBe(18);
    expect(passwordProblem(pw)).toBe('length');
  });

  it('accepts exactly 10 and 128 and rejects 9 and 129', () => {
    expect(passwordProblem('a'.repeat(9))).toBe('length');
    expect(passwordProblem('a'.repeat(10))).toBeNull();
    expect(passwordProblem('a'.repeat(128))).toBeNull();
    expect(passwordProblem('a'.repeat(129))).toBe('length');
    expect(passwordProblem('')).toBe('length');
  });

  it('applies the 128 limit in code points for astral characters too', () => {
    expect(passwordProblem('\u{1f600}'.repeat(128))).toBeNull();
    expect(passwordProblem('\u{1f600}'.repeat(129))).toBe('length');
  });

  it('counts after NFC: five decomposed accents are 10 code points raw but 5 after composing', () => {
    const decomposed = 'e\u0301'.repeat(5);
    expect([...decomposed]).toHaveLength(10);
    expect([...normalizePassword(decomposed)]).toHaveLength(5);
    expect(passwordProblem(decomposed)).toBe('length');
    expect(passwordProblem(normalizePassword(decomposed))).toBe('length');
  });

  it('counts after NFC the other way: ten decomposed accents are 20 raw but 10 composed, which passes', () => {
    const decomposed = 'e\u0301'.repeat(10);
    expect(passwordProblem(decomposed)).toBeNull();
    // 128 decomposed accents are 256 raw code points, so only counting after NFC lets this pass.
    expect(passwordProblem('e\u0301'.repeat(128))).toBeNull();
    expect(passwordProblem('e\u0301'.repeat(129))).toBe('length');
  });

  it('has no character-type rules: spaces, one repeated character, and symbols are fine', () => {
    expect(passwordProblem(' '.repeat(10))).toBeNull();
    expect(passwordProblem('aaaaaaaaaa')).toBeNull();
    expect(passwordProblem('1234567890')).toBeNull();
    expect(passwordProblem('!@#$%^&*()')).toBeNull();
  });
});

describe('normalizeRecoveryCode', () => {
  it('ignores case, spaces, and dashes', () => {
    expect(normalizeRecoveryCode('k7qd m2xp-9rwt 4hzb')).toBe('K7QDM2XP9RWT4HZB');
    expect(normalizeRecoveryCode('K7QD-M2XP-9RWT-4HZB')).toBe('K7QDM2XP9RWT4HZB');
    expect(normalizeRecoveryCode('k7qdm2xp9rwt4hzb')).toBe('K7QDM2XP9RWT4HZB');
    expect(normalizeRecoveryCode('  k7qd--m2xp   9rwt-  -4hzb  ')).toBe('K7QDM2XP9RWT4HZB');
    expect(normalizeRecoveryCode('-K7QD-M2XP-9RWT-4HZB-')).toBe('K7QDM2XP9RWT4HZB');
  });

  it('reads O as 0, and I and L as 1, in either case', () => {
    expect(normalizeRecoveryCode('OOOOOOOOOOOOOOOO')).toBe('0'.repeat(16));
    expect(normalizeRecoveryCode('oooooooooooooooo')).toBe('0'.repeat(16));
    expect(normalizeRecoveryCode('IIIIIIIIIIIIIIII')).toBe('1'.repeat(16));
    expect(normalizeRecoveryCode('iiiiiiiiiiiiiiii')).toBe('1'.repeat(16));
    expect(normalizeRecoveryCode('LLLLLLLLLLLLLLLL')).toBe('1'.repeat(16));
    expect(normalizeRecoveryCode('llllllllllllllll')).toBe('1'.repeat(16));
    expect(normalizeRecoveryCode('OILOILOILOILOILO')).toBe('011'.repeat(5) + '0');
    expect(normalizeRecoveryCode('K7QD-M2XP-9RWT-4HZB'.replace('K7QD', 'KOIL'))).toBe('K011M2XP9RWT4HZB');
  });

  it('accepts exactly 16 alphabet characters', () => {
    expect(normalizeRecoveryCode(RECOVERY_ALPHABET.slice(0, 16))).toBe(RECOVERY_ALPHABET.slice(0, 16));
    expect(normalizeRecoveryCode(RECOVERY_ALPHABET.slice(16))).toBe(RECOVERY_ALPHABET.slice(16));
  });

  it('gives null for U in either case, because Crockford leaves it out', () => {
    expect(normalizeRecoveryCode('K7QD-M2XP-9RWT-4HZU')).toBeNull();
    expect(normalizeRecoveryCode('K7QD-M2XP-9RWT-4HZu')).toBeNull();
    expect(normalizeRecoveryCode('UUUUUUUUUUUUUUUU')).toBeNull();
  });

  it('gives null for 15 or 17 characters, counted after spaces and dashes are removed', () => {
    expect(normalizeRecoveryCode('K7QDM2XP9RWT4HZ')).toBeNull();
    expect(normalizeRecoveryCode('K7QD-M2XP-9RWT-4HZ')).toBeNull();
    expect(normalizeRecoveryCode('K7QDM2XP9RWT4HZBK')).toBeNull();
    expect(normalizeRecoveryCode('K7QD-M2XP-9RWT-4HZB-K')).toBeNull();
    expect(normalizeRecoveryCode('0'.repeat(32))).toBeNull();
  });

  it('gives null for empty input and for input that is only spaces and dashes', () => {
    expect(normalizeRecoveryCode('')).toBeNull();
    expect(normalizeRecoveryCode('   ')).toBeNull();
    expect(normalizeRecoveryCode('----')).toBeNull();
    expect(normalizeRecoveryCode(' - - ')).toBeNull();
  });

  it('gives null for any punctuation other than spaces and dashes', () => {
    for (const bad of ['_', '.', ',', '/', '*', '+', '=', ':', '#', '!', '\u{1f600}']) {
      expect(normalizeRecoveryCode(`K7QD${bad}M2XP9RWT4HZB`), bad).toBeNull();
      expect(normalizeRecoveryCode(`K7QDM2XP9RWT4HZ${bad}`), bad).toBeNull();
    }
    expect(normalizeRecoveryCode('K7QD_M2XP_9RWT_4HZB')).toBeNull();
  });

  it('gives null for non-ASCII look-alikes of alphabet characters', () => {
    expect(normalizeRecoveryCode('\uff2b7QDM2XP9RWT4HZB')).toBeNull();
    expect(normalizeRecoveryCode('K7QDM2XP9RWT4HZ\u0411')).toBeNull();
  });

  it('is idempotent on its own output', () => {
    const n = normalizeRecoveryCode('k7qd m2xp-9rwt 4hzb');
    expect(n).not.toBeNull();
    expect(normalizeRecoveryCode(n as string)).toBe(n);
  });
});

describe('formatRecoveryCode', () => {
  it('groups 16 characters into four groups of four', () => {
    expect(formatRecoveryCode('K7QDM2XP9RWT4HZB')).toBe('K7QD-M2XP-9RWT-4HZB');
    expect(formatRecoveryCode('0'.repeat(16))).toBe('0000-0000-0000-0000');
  });

  it('round trips with normalizeRecoveryCode', () => {
    for (const code of ['K7QDM2XP9RWT4HZB', RECOVERY_ALPHABET.slice(0, 16), RECOVERY_ALPHABET.slice(16)]) {
      const formatted = formatRecoveryCode(code);
      expect(formatted).toMatch(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/);
      expect(normalizeRecoveryCode(formatted)).toBe(code);
    }
    const typed = normalizeRecoveryCode('k7qd m2xp-9rwt 4hzb') as string;
    expect(formatRecoveryCode(typed)).toBe('K7QD-M2XP-9RWT-4HZB');
  });

  it('only ever produces alphabet characters and dashes', () => {
    const formatted = formatRecoveryCode(RECOVERY_ALPHABET.slice(0, 16));
    for (const ch of formatted.replaceAll('-', '')) expect(RECOVERY_ALPHABET).toContain(ch);
  });
});

describe('shared-code boundary', () => {
  const dir = import.meta.dirname;

  it.each(['rules.ts', 'schema.ts'])('%s imports nothing from Node or the server', (file) => {
    const src = fs.readFileSync(path.join(dir, file), 'utf8');
    const specifiers = [...src.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1] as string);
    for (const s of specifiers) {
      expect(s, `${file} imports ${s}`).not.toMatch(/^node:/);
      expect(s, `${file} imports ${s}`).not.toMatch(/server/);
      expect(s, `${file} imports ${s}`).not.toMatch(/^(fs|path|crypto|os|buffer|stream|util)(\/|$)/);
    }
    expect(src).not.toMatch(/\bprocess\.env\b/);
    expect(src).not.toMatch(/\brequire\(/);
  });
});
