// Pure rules shared by the account page (inline hints) and the server. No Node, no server imports.

export const USERNAME = { min: 3, max: 24, pattern: /^[a-z0-9_-]+$/ } as const;
export const PASSWORD = { min: 10, max: 128 } as const;

/** Crockford base32 without I, L, O, and U. 16 characters is 80 random bits. */
export const RECOVERY_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

const RECOVERY_LENGTH = 16;

export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase();
}

export function usernameProblem(name: string): 'length' | 'characters' | null {
  const length = [...name].length;
  if (length < USERNAME.min || length > USERNAME.max) return 'length';
  if (!USERNAME.pattern.test(name)) return 'characters';
  return null;
}

export function normalizePassword(input: string): string {
  return input.normalize('NFC');
}

/** Length in code points, after NFC. */
export function passwordProblem(pw: string): 'length' | null {
  const length = [...normalizePassword(pw)].length;
  return length < PASSWORD.min || length > PASSWORD.max ? 'length' : null;
}

/** Forgiving input: case, spaces, and dashes are ignored; O reads as 0, I and L as 1. */
export function normalizeRecoveryCode(input: string): string | null {
  const compact = input.replace(/[\s-]+/g, '');
  // Check ASCII before upcasing, so characters like "ß" can't turn into valid letters.
  if (!/^[0-9A-Za-z]+$/.test(compact)) return null;
  const code = compact.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1');
  if (code.length !== RECOVERY_LENGTH) return null;
  for (const ch of code) if (!RECOVERY_ALPHABET.includes(ch)) return null;
  return code;
}

export function formatRecoveryCode(normalized: string): string {
  return normalized.replace(/(.{4})(?=.)/g, '$1-');
}
