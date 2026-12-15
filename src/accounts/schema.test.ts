import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  ACCOUNT_ERROR_CODES,
  deleteBody,
  errorResponse,
  meResponse,
  newCodeBody,
  okResponse,
  passwordBody,
  recoverBody,
  recoverResponse,
  recoveryCodeResponse,
  showCodeBody,
  signinBody,
  signinResponse,
  signoutBody,
  signupBody,
  signupResponse,
  type AccountError,
  type AccountErrorCode,
  type RecoverBody,
  type SigninBody,
  type SignupBody,
} from './schema.ts';
import { normalizeRecoveryCode } from './rules.ts';

// Contract assumed by these tests (see the task 3 report):
//   request bodies:  signupBody, signinBody, signoutBody, recoverBody, passwordBody,
//                    deleteBody, showCodeBody, newCodeBody  (all strict Zod objects)
//   responses:       signupResponse, signinResponse, recoverResponse, okResponse, meResponse,
//                    recoveryCodeResponse, errorResponse
//   Usernames are trimmed and lowercased by the schema, then checked with the shared rules.
//   New passwords (password, newPassword) are NFC-normalized and length-checked by the schema.
//   Existing passwords (signin password, currentPassword, delete and reveal passwords) are
//   NFC-normalized and capped at 128 code points, with no minimum, so a wrong short password is a
//   401 and never a 400.
//   The common-password blocklist and the recovery-code format are NOT checked by the schemas
//   (the first is server only, the second must reach the handler so a malformed code still
//   counts against the rate limit).

const GOOD_PASSWORD = 'correct horse battery';
const GOOD_CODE = 'K7QD-M2XP-9RWT-4HZB';
const UUID = '3f2b8c1e-5a4d-4e6f-9b0a-1c2d3e4f5a6b';

type Schema = { safeParse(input: unknown): { success: boolean; data?: unknown; error?: { issues: { code: string; path: PropertyKey[]; message: string }[] } } };

function paths(schema: Schema, input: unknown): string[] {
  const r = schema.safeParse(input);
  expect(r.success, 'expected the input to be rejected').toBe(false);
  return (r.error?.issues ?? []).map((i) => i.path.join('.'));
}

function data<T = Record<string, unknown>>(schema: Schema, input: unknown): T {
  const r = schema.safeParse(input);
  expect(r.success, JSON.stringify(r.error?.issues)).toBe(true);
  return r.data as T;
}

const REQUESTS: [string, Schema, Record<string, unknown>][] = [
  ['signupBody', signupBody, { username: 'mhonn_1', password: GOOD_PASSWORD }],
  ['signinBody', signinBody, { username: 'mhonn_1', password: GOOD_PASSWORD }],
  ['signoutBody', signoutBody, { everywhere: true }],
  ['recoverBody', recoverBody, { username: 'mhonn_1', recoveryCode: GOOD_CODE, newPassword: GOOD_PASSWORD }],
  ['passwordBody', passwordBody, { currentPassword: GOOD_PASSWORD, newPassword: 'another long password' }],
  ['deleteBody', deleteBody, { password: GOOD_PASSWORD }],
  ['showCodeBody', showCodeBody, { password: GOOD_PASSWORD }],
  ['newCodeBody', newCodeBody, { password: GOOD_PASSWORD }],
];

describe('every request schema', () => {
  it.each(REQUESTS)('%s accepts its valid body', (_name, schema, body) => {
    expect(schema.safeParse(body).success).toBe(true);
  });

  it.each(REQUESTS)('%s rejects an unknown extra key and names it without echoing the value', (_name, schema, body) => {
    const r = schema.safeParse({ ...body, extra: 'super-secret-value-123' });
    expect(r.success).toBe(false);
    expect(r.error?.issues.some((i) => i.code === 'unrecognized_keys')).toBe(true);
    expect(JSON.stringify(r.error?.issues)).not.toContain('super-secret-value-123');
  });

  it.each(REQUESTS)('%s rejects an email key, because no email is ever collected', (_name, schema, body) => {
    const r = schema.safeParse({ ...body, email: 'someone@example.com' });
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).not.toContain('someone@example.com');
    for (const key of ['Email', 'e-mail', 'mail', 'emailAddress']) {
      expect(schema.safeParse({ ...body, [key]: 'someone@example.com' }).success, key).toBe(false);
    }
  });

  it.each(REQUESTS)('%s rejects a __proto__ key arriving from JSON', (_name, schema, body) => {
    const raw = JSON.stringify({ ...body, __proto__x: 1 }).replace('__proto__x', '__proto__');
    expect(schema.safeParse(JSON.parse(raw)).success).toBe(false);
  });

  it.each(REQUESTS)('%s rejects a body that is not an object', (_name, schema) => {
    for (const bad of [null, undefined, 'text', 42, true, [], [{}]]) {
      expect(schema.safeParse(bad).success, String(bad)).toBe(false);
    }
  });

  it.each(REQUESTS.filter(([n]) => n !== 'signoutBody'))('%s rejects a body with a missing field and one with a wrong type', (_name, schema, body) => {
    for (const key of Object.keys(body)) {
      const rest = Object.fromEntries(Object.entries(body).filter(([k]) => k !== key));
      expect(schema.safeParse(rest).success, `missing ${key}`).toBe(false);
      for (const bad of [123, null, true, ['x'], { a: 1 }]) {
        expect(schema.safeParse({ ...body, [key]: bad }).success, `${key}=${JSON.stringify(bad)}`).toBe(false);
      }
    }
  });
});

describe('username fields', () => {
  const withUsername = (username: unknown) => ({ username, password: GOOD_PASSWORD });

  it.each([
    ['signupBody', signupBody],
    ['signinBody', signinBody],
  ] as [string, Schema][])('%s trims and lowercases a valid username', (_n, schema) => {
    expect(data(schema, withUsername('  Mhonn_1 ')).username).toBe('mhonn_1');
  });

  it('recoverBody trims and lowercases a valid username too', () => {
    const out = data(recoverBody, { username: ' MHONN_1', recoveryCode: GOOD_CODE, newPassword: GOOD_PASSWORD });
    expect(out.username).toBe('mhonn_1');
  });

  it.each([
    ['signupBody', signupBody, withUsername],
    ['signinBody', signinBody, withUsername],
    ['recoverBody', recoverBody, (username: unknown) => ({ username, recoveryCode: GOOD_CODE, newPassword: GOOD_PASSWORD })],
  ] as [string, Schema, (u: unknown) => unknown][])('%s rejects a username over 24 characters before any lookup, and points at it', (_n, schema, make) => {
    expect(paths(schema, make('a'.repeat(25)))).toContain('username');
    expect(paths(schema, make('a'.repeat(5000)))).toContain('username');
    expect(paths(schema, make('Z'.repeat(25)))).toContain('username');
  });

  it('applies the 3 to 24 boundaries after trimming', () => {
    expect(signupBody.safeParse(withUsername('abc')).success).toBe(true);
    expect(signupBody.safeParse(withUsername('a'.repeat(24))).success).toBe(true);
    expect(signupBody.safeParse(withUsername(` ${'A'.repeat(24)} `)).success).toBe(true);
    expect(paths(signupBody, withUsername('ab'))).toContain('username');
    expect(paths(signupBody, withUsername(' ab '))).toContain('username');
    expect(paths(signupBody, withUsername(''))).toContain('username');
    expect(paths(signupBody, withUsername('   '))).toContain('username');
  });

  it('rejects characters outside the username alphabet', () => {
    for (const bad of ['a b c', 'a.b', '\u00e9-name', 'name@host', 'na\u0000me', '\u540d\u524d\u540d\u524d']) {
      expect(paths(signupBody, withUsername(bad)), bad).toContain('username');
    }
  });

  it('does not echo the rejected username in the issues', () => {
    const r = signupBody.safeParse(withUsername('not valid!!'));
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).not.toContain('not valid!!');
  });

  it('keeps only the username issue when only the username is bad', () => {
    expect(paths(signupBody, withUsername('x'))).toEqual(['username']);
  });
});

describe('new password fields', () => {
  it('signupBody accepts 10 and 128 code points and rejects 9 and 129, pointing at password', () => {
    const body = (password: string) => ({ username: 'abc', password });
    expect(signupBody.safeParse(body('a'.repeat(10))).success).toBe(true);
    expect(signupBody.safeParse(body('a'.repeat(128))).success).toBe(true);
    expect(paths(signupBody, body('a'.repeat(9)))).toEqual(['password']);
    expect(paths(signupBody, body('a'.repeat(129)))).toEqual(['password']);
    expect(paths(signupBody, body(''))).toEqual(['password']);
    expect(paths(signupBody, body('a'.repeat(100000)))).toEqual(['password']);
  });

  it('counts code points, so nine emoji plus a letter passes and nine emoji do not', () => {
    const body = (password: string) => ({ username: 'abc', password });
    expect(signupBody.safeParse(body('\u{1f600}'.repeat(9) + 'a')).success).toBe(true);
    expect(paths(signupBody, body('\u{1f600}'.repeat(9)))).toEqual(['password']);
    expect(signupBody.safeParse(body('\u{1f600}'.repeat(128))).success).toBe(true);
    expect(paths(signupBody, body('\u{1f600}'.repeat(129)))).toEqual(['password']);
  });

  it('hands back the NFC-normalized password, and counts after normalizing', () => {
    const out = data(signupBody, { username: 'abc', password: 'cafe\u0301 cafe\u0301!' });
    expect(out.password).toBe('caf\u00e9 caf\u00e9!');
    expect(paths(signupBody, { username: 'abc', password: 'e\u0301'.repeat(5) })).toEqual(['password']);
    expect(signupBody.safeParse({ username: 'abc', password: 'e\u0301'.repeat(10) }).success).toBe(true);
  });

  it('keeps spaces in the password and does not trim it', () => {
    const out = data(signupBody, { username: 'abc', password: '  spaced out  ' });
    expect(out.password).toBe('  spaced out  ');
  });

  it('does not check the common-password blocklist (that is server only)', () => {
    expect(signupBody.safeParse({ username: 'abc', password: 'qwertyuiop' }).success).toBe(true);
  });

  it('never echoes a rejected password in its issues', () => {
    const r = signupBody.safeParse({ username: 'abc', password: 'SECRETpw' });
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).not.toContain('SECRETpw');
  });

  it('applies the same rule to recoverBody.newPassword and passwordBody.newPassword', () => {
    const recover = (newPassword: string) => ({ username: 'abc', recoveryCode: GOOD_CODE, newPassword });
    expect(paths(recoverBody, recover('short'))).toEqual(['newPassword']);
    expect(paths(recoverBody, recover('a'.repeat(129)))).toEqual(['newPassword']);
    expect(recoverBody.safeParse(recover('a'.repeat(10))).success).toBe(true);
    expect(data(recoverBody, recover('cafe\u0301 cafe\u0301!')).newPassword).toBe('caf\u00e9 caf\u00e9!');

    const change = (newPassword: string) => ({ currentPassword: GOOD_PASSWORD, newPassword });
    expect(paths(passwordBody, change('short'))).toEqual(['newPassword']);
    expect(paths(passwordBody, change('a'.repeat(129)))).toEqual(['newPassword']);
    expect(passwordBody.safeParse(change('a'.repeat(128))).success).toBe(true);
    expect(data(passwordBody, change('cafe\u0301 cafe\u0301!')).newPassword).toBe('caf\u00e9 caf\u00e9!');
  });
});

describe('existing password fields', () => {
  const cases: [string, Schema, (p: unknown) => unknown, string][] = [
    ['signinBody.password', signinBody, (p) => ({ username: 'abc', password: p }), 'password'],
    ['passwordBody.currentPassword', passwordBody, (p) => ({ currentPassword: p, newPassword: GOOD_PASSWORD }), 'currentPassword'],
    ['deleteBody.password', deleteBody, (p) => ({ password: p }), 'password'],
    ['showCodeBody.password', showCodeBody, (p) => ({ password: p }), 'password'],
    ['newCodeBody.password', newCodeBody, (p) => ({ password: p }), 'password'],
  ];

  it.each(cases)('%s caps the length at 128 code points before any hashing', (_n, schema, make, field) => {
    expect(schema.safeParse(make('a'.repeat(128))).success).toBe(true);
    expect(paths(schema, make('a'.repeat(129)))).toEqual([field]);
    expect(paths(schema, make('a'.repeat(100000)))).toEqual([field]);
    expect(schema.safeParse(make('\u{1f600}'.repeat(128))).success).toBe(true);
    expect(paths(schema, make('\u{1f600}'.repeat(129)))).toEqual([field]);
  });

  it.each(cases)('%s has no minimum, so a short wrong password is a 401 and not a 400', (_n, schema, make) => {
    expect(schema.safeParse(make('short')).success).toBe(true);
    expect(schema.safeParse(make('x')).success).toBe(true);
  });

  it.each(cases)('%s hands back the NFC-normalized password', (_n, schema, make, field) => {
    const out = data(schema, make('cafe\u0301!'));
    expect(out[field]).toBe('caf\u00e9!');
  });
});

describe('recoverBody.recoveryCode', () => {
  const body = (recoveryCode: unknown) => ({ username: 'abc', recoveryCode, newPassword: GOOD_PASSWORD });

  it('accepts a code in any forgiving spelling, in a form that still normalizes to the same code', () => {
    for (const typed of [GOOD_CODE, 'k7qd m2xp-9rwt 4hzb', 'K7QDM2XP9RWT4HZB', ' k7qd-m2xp-9rwt-4hzb ']) {
      const out = data<{ recoveryCode: string }>(recoverBody, body(typed));
      expect(normalizeRecoveryCode(out.recoveryCode), typed).toBe('K7QDM2XP9RWT4HZB');
    }
  });

  it('lets a malformed code through to the handler, so it still counts against the rate limit', () => {
    for (const typed of ['zzz', 'K7QD-M2XP-9RWT-4HZU', 'too short', '!!!!']) {
      expect(recoverBody.safeParse(body(typed)).success, typed).toBe(true);
    }
  });

  it('caps the length of the raw code so a huge string never reaches a hash', () => {
    expect(paths(recoverBody, body('K'.repeat(10000)))).toEqual(['recoveryCode']);
  });

  it('requires a string', () => {
    for (const bad of [undefined, null, 1234567890123456, ['K7QD']]) {
      expect(recoverBody.safeParse(body(bad)).success).toBe(false);
    }
  });
});

describe('signoutBody', () => {
  it('accepts an empty object or everywhere: true', () => {
    expect(signoutBody.safeParse({}).success).toBe(true);
    expect(signoutBody.safeParse({ everywhere: true }).success).toBe(true);
  });

  it('rejects everywhere set to anything but true', () => {
    for (const bad of [false, 'true', 1, null, 'yes', {}]) {
      expect(signoutBody.safeParse({ everywhere: bad }).success, JSON.stringify(bad)).toBe(false);
    }
  });
});

describe('request body types', () => {
  it('match the endpoint table', () => {
    expectTypeOf<SignupBody>().toHaveProperty('username').toBeString();
    expectTypeOf<SignupBody>().toHaveProperty('password').toBeString();
    expectTypeOf<SigninBody>().toHaveProperty('username').toBeString();
    expectTypeOf<RecoverBody>().toHaveProperty('recoveryCode').toBeString();
    expectTypeOf<RecoverBody>().toHaveProperty('newPassword').toBeString();
    expectTypeOf<SignupBody>().not.toHaveProperty('email');
    expectTypeOf<RecoverBody>().not.toHaveProperty('email');
  });
});

describe('responses', () => {
  const signup = { userId: UUID, username: 'mhonn_1', recoveryCode: GOOD_CODE };

  it('signupResponse and recoverResponse carry userId, username, and the formatted recovery code', () => {
    for (const schema of [signupResponse, recoverResponse]) {
      const out = data(schema, signup);
      expect(out).toEqual(signup);
    }
  });

  it.each([
    ['signupResponse', signupResponse],
    ['recoverResponse', recoverResponse],
  ] as [string, Schema][])('%s rejects missing fields and a malformed recovery code', (_n, schema) => {
    for (const key of Object.keys(signup)) {
      const rest = Object.fromEntries(Object.entries(signup).filter(([k]) => k !== key));
      expect(schema.safeParse(rest).success, `missing ${key}`).toBe(false);
    }
    for (const bad of ['K7QD-M2XP-9RWT-4HZU', 'K7QD-M2XP', '', 'not a code', 12345]) {
      expect(schema.safeParse({ ...signup, recoveryCode: bad }).success, String(bad)).toBe(false);
    }
    expect(schema.safeParse({ ...signup, userId: '' }).success).toBe(false);
    expect(schema.safeParse({ ...signup, userId: 7 }).success).toBe(false);
  });

  it('signinResponse carries userId and username and no recovery code', () => {
    expect(data(signinResponse, { userId: UUID, username: 'mhonn_1' })).toEqual({ userId: UUID, username: 'mhonn_1' });
    expect(signinResponse.safeParse({ userId: UUID }).success).toBe(false);
    expect(signinResponse.safeParse({ username: 'mhonn_1' }).success).toBe(false);
    const withCode = signinResponse.safeParse({ userId: UUID, username: 'mhonn_1', recoveryCode: GOOD_CODE });
    if (withCode.success) expect(withCode.data).not.toHaveProperty('recoveryCode');
  });

  it('okResponse is exactly { ok: true }', () => {
    expect(okResponse.safeParse({ ok: true }).success).toBe(true);
    for (const bad of [{}, { ok: false }, { ok: 'true' }, { ok: 1 }, null]) {
      expect(okResponse.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
    }
  });

  it('meResponse has a null lastSyncAt until sync writes it', () => {
    expect(data(meResponse, { userId: UUID, username: 'mhonn_1', lastSyncAt: null }).lastSyncAt).toBeNull();
    expect(data(meResponse, { userId: UUID, username: 'mhonn_1', lastSyncAt: 1_700_000_000_000 }).lastSyncAt).toBe(1_700_000_000_000);
    expect(meResponse.safeParse({ userId: UUID, username: 'mhonn_1' }).success).toBe(false);
    expect(meResponse.safeParse({ userId: UUID, username: 'mhonn_1', lastSyncAt: '2026-01-01' }).success).toBe(false);
    expect(meResponse.safeParse({ userId: UUID, username: 'mhonn_1', lastSyncAt: undefined }).success).toBe(false);
  });

  it('recoveryCodeResponse carries only the formatted code', () => {
    expect(data(recoveryCodeResponse, { recoveryCode: GOOD_CODE })).toEqual({ recoveryCode: GOOD_CODE });
    expect(recoveryCodeResponse.safeParse({}).success).toBe(false);
    expect(recoveryCodeResponse.safeParse({ recoveryCode: 'nope' }).success).toBe(false);
    expect(recoveryCodeResponse.safeParse({ recoveryCode: 'K7QD-M2XP-9RWT-4HZU' }).success).toBe(false);
  });

  it.each([
    ['signupResponse', signupResponse, signup],
    ['signinResponse', signinResponse, { userId: UUID, username: 'mhonn_1' }],
    ['recoverResponse', recoverResponse, signup],
    ['meResponse', meResponse, { userId: UUID, username: 'mhonn_1', lastSyncAt: null }],
  ] as [string, Schema, Record<string, unknown>][])('%s never carries an email, whether it rejects or strips it', (_n, schema, body) => {
    const r = schema.safeParse({ ...body, email: 'someone@example.com' });
    if (r.success) expect(r.data).not.toHaveProperty('email');
  });
});

describe('ACCOUNT_ERROR_CODES', () => {
  it('lists exactly the codes in the spec error table', () => {
    expect([...ACCOUNT_ERROR_CODES].sort()).toEqual(
      ['invalid', 'origin', 'rate-limited', 'server', 'signed-out', 'taken', 'too-large', 'json-only', 'unavailable', 'wrong-credentials'].sort(),
    );
    expect(new Set(ACCOUNT_ERROR_CODES).size).toBe(ACCOUNT_ERROR_CODES.length);
  });

  it('types every code as AccountErrorCode and shapes AccountError as the spec says', () => {
    const code: AccountErrorCode = 'wrong-credentials';
    const err: AccountError = { code, message: 'Username or password is wrong.' };
    const full: AccountError = { code: 'rate-limited', message: 'Slow down.', field: 'password', retryAfter: 30 };
    expect(err.code).toBe('wrong-credentials');
    expect(full.retryAfter).toBe(30);
    expectTypeOf<AccountError['code']>().toEqualTypeOf<AccountErrorCode>();
    expectTypeOf<AccountError['message']>().toBeString();
    expectTypeOf<AccountError>().toHaveProperty('field');
    expectTypeOf<AccountError>().toHaveProperty('retryAfter');
  });
});

describe('errorResponse', () => {
  it('accepts { error: { code, message } } for every known code', () => {
    for (const code of ACCOUNT_ERROR_CODES) {
      expect(data(errorResponse, { error: { code, message: 'A message.' } })).toEqual({ error: { code, message: 'A message.' } });
    }
  });

  it('accepts the optional field and retryAfter', () => {
    const body = { error: { code: 'rate-limited', message: 'Too many tries.', field: 'password', retryAfter: 42 } };
    expect(data(errorResponse, body)).toEqual(body);
    expect(data(errorResponse, { error: { code: 'invalid', message: 'No.', field: 'username' } })).toEqual({
      error: { code: 'invalid', message: 'No.', field: 'username' },
    });
  });

  it('rejects an unknown code, a missing message, wrong types, and a missing error wrapper', () => {
    expect(errorResponse.safeParse({ error: { code: 'nope', message: 'x' } }).success).toBe(false);
    expect(errorResponse.safeParse({ error: { code: 'invalid' } }).success).toBe(false);
    expect(errorResponse.safeParse({ error: { code: 'invalid', message: 5 } }).success).toBe(false);
    expect(errorResponse.safeParse({ error: { code: 'rate-limited', message: 'x', retryAfter: 'soon' } }).success).toBe(false);
    expect(errorResponse.safeParse({ error: { code: 'invalid', message: 'x', field: 7 } }).success).toBe(false);
    expect(errorResponse.safeParse({ code: 'invalid', message: 'x' }).success).toBe(false);
    expect(errorResponse.safeParse({}).success).toBe(false);
    expect(errorResponse.safeParse(null).success).toBe(false);
  });
});
