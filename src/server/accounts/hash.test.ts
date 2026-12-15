// @vitest-environment node
import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { PROD_HASH_PARAMS, DUMMY_SECRET, assertArgon2Available, createHasher, needsRehash } from './hash.ts';
import { TEST_HASH_PARAMS } from '../testing/harness.ts';

// ---------------------------------------------------------------------------------------------
// Helpers. PHC strings are built with Node's own argon2, so these tests check the real format.
// ---------------------------------------------------------------------------------------------

const b64 = (buf: Uint8Array) => Buffer.from(buf).toString('base64').replace(/=+$/, '');

interface PhcOptions {
  algorithm?: 'argon2id' | 'argon2i' | 'argon2d';
  m?: number;
  t?: number;
  p?: number;
  tagLength?: number;
  secret?: string;
  salt?: Uint8Array;
}

/** A real PHC string, computed with `crypto.argon2Sync` (small settings unless told otherwise). */
function realPhc(o: PhcOptions = {}): string {
  const { algorithm = 'argon2id', m = 1024, t = 1, p = 1, tagLength = 32, secret = 'correct horse battery' } = o;
  const salt = o.salt ?? crypto.randomBytes(16);
  const tag = crypto.argon2Sync(algorithm, {
    message: Buffer.from(secret, 'utf8'),
    nonce: salt,
    memory: m,
    passes: t,
    parallelism: p,
    tagLength,
  });
  return `$${algorithm}$v=19$m=${m},t=${t},p=${p}$${b64(salt)}$${b64(tag)}`;
}

/** A well-formed PHC string whose salt and tag are random filler. Never computed, so it can carry absurd settings. */
function fakePhc(params: string, algorithm = 'argon2id', version = 'v=19'): string {
  return `$${algorithm}$${version}$${params}$${b64(crypto.randomBytes(16))}$${b64(crypto.randomBytes(32))}`;
}

type Argon2Fn = (algorithm: string, params: Record<string, unknown>, cb: (err: Error | null, key: Buffer) => void) => void;

/** Wraps the real `crypto.argon2` so tests can count and inspect calls while still computing real hashes. */
function spyCrypto() {
  const argon2 = vi.fn<Argon2Fn>((algorithm, params, cb) => (crypto.argon2 as unknown as Argon2Fn)(algorithm, params, cb));
  return { argon2 };
}

// The injection point for the argon2 check and for call counting is `createHasher(params, cryptoImpl)`
// and `assertArgon2Available(cryptoImpl, nodeVersion)`. `as never` keeps the stubs assignable to whatever
// parameter type the implementation declares.
const asCrypto = (stub: object) => stub as never;

const SECRET = 'correct horse battery';

// ---------------------------------------------------------------------------------------------

describe('PROD_HASH_PARAMS', () => {
  it('pins the OWASP baseline from the spec: 19 MiB, 2 passes, 1 lane, 32-byte tag', () => {
    expect(PROD_HASH_PARAMS).toEqual({ memoryKiB: 19456, passes: 2, parallelism: 1, tagLength: 32 });
  });
});

describe('assertArgon2Available', () => {
  const MESSAGE = (version: string) =>
    `Accounts need Node 24.7 or newer: crypto.argon2 is missing in Node ${version}. Pick a newer Node version for the deployment.`;

  it('passes on the real Node this repo runs on, which has crypto.argon2', () => {
    expect(typeof crypto.argon2).toBe('function');
    expect(() => assertArgon2Available()).not.toThrow();
  });

  it('throws the exact message, with the Node version, when the crypto module has no argon2', () => {
    expect(() => assertArgon2Available(asCrypto({}), '22.11.0')).toThrow(new Error(MESSAGE('22.11.0')));
  });

  it('throws an Error whose message is exactly the spec text', () => {
    let caught: unknown;
    try {
      assertArgon2Available(asCrypto({}), '20.0.0');
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toBe(MESSAGE('20.0.0'));
  });

  it('treats a non-function argon2 as missing', () => {
    expect(() => assertArgon2Available(asCrypto({ argon2: undefined }), '22.0.0')).toThrow(MESSAGE('22.0.0'));
    expect(() => assertArgon2Available(asCrypto({ argon2: 'yes' }), '22.0.0')).toThrow(MESSAGE('22.0.0'));
  });

  it('accepts a crypto stub that has an argon2 function', () => {
    expect(() => assertArgon2Available(asCrypto({ argon2: () => undefined }), '24.7.0')).not.toThrow();
  });

  it('defaults the reported version to the running Node (process.versions.node, no "v" prefix)', () => {
    expect(() => assertArgon2Available(asCrypto({}))).toThrow(MESSAGE(process.versions.node));
  });

  it('is called by createHasher, synchronously, so the failure is at boot and not on the first sign-up', () => {
    expect(() => createHasher(TEST_HASH_PARAMS, asCrypto({}))).toThrow(MESSAGE(process.versions.node));
  });
});

describe('hash and verify (real argon2id)', () => {
  const hasher = createHasher(TEST_HASH_PARAMS);

  it('verifies the secret it hashed', async () => {
    expect(await hasher.verify(await hasher.hash(SECRET), SECRET)).toBe(true);
  });

  it('rejects a one-letter change, a changed case, an added space, and a truncation', async () => {
    const stored = await hasher.hash(SECRET);
    expect(await hasher.verify(stored, 'correct horse batterz')).toBe(false);
    expect(await hasher.verify(stored, 'Correct horse battery')).toBe(false);
    expect(await hasher.verify(stored, `${SECRET} `)).toBe(false);
    expect(await hasher.verify(stored, SECRET.slice(0, -1))).toBe(false);
    expect(await hasher.verify(stored, '')).toBe(false);
  });

  it('writes a canonical PHC string: argon2id, v=19, the given settings, a 16-byte salt and a 32-byte tag', async () => {
    const stored = await hasher.hash(SECRET);
    expect(stored).toMatch(/^\$argon2id\$v=19\$m=1024,t=1,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/);
    const [, algorithm, version, params, salt, tag] = stored.split('$');
    expect([algorithm, version, params]).toEqual(['argon2id', 'v=19', 'm=1024,t=1,p=1']);
    expect(Buffer.from(salt!, 'base64')).toHaveLength(16);
    expect(Buffer.from(tag!, 'base64')).toHaveLength(32);
  });

  it('is real argon2id: the stored tag equals crypto.argon2Sync over the same salt and settings', async () => {
    const stored = await hasher.hash(SECRET);
    const [, , , , salt, tag] = stored.split('$');
    const expected = crypto.argon2Sync('argon2id', {
      message: Buffer.from(SECRET, 'utf8'),
      nonce: Buffer.from(salt!, 'base64'),
      memory: 1024,
      passes: 1,
      parallelism: 1,
      tagLength: 32,
    });
    expect(tag).toBe(b64(expected));
  });

  it('verifies a PHC string made elsewhere by Node argon2 (interop, not just self-consistency)', async () => {
    expect(await hasher.verify(realPhc({ secret: SECRET }), SECRET)).toBe(true);
    expect(await hasher.verify(realPhc({ secret: SECRET }), 'wrong secret')).toBe(false);
  });

  it('uses the settings it was created with, so other settings land in the string', async () => {
    const custom = createHasher({ memoryKiB: 2048, passes: 2, parallelism: 2, tagLength: 24 });
    const stored = await custom.hash(SECRET);
    expect(stored.startsWith('$argon2id$v=19$m=2048,t=2,p=2$')).toBe(true);
    expect(Buffer.from(stored.split('$')[5]!, 'base64')).toHaveLength(24);
    expect(await custom.verify(stored, SECRET)).toBe(true);
  });

  it('reads the settings from the stored string, not from the hasher: old hashes still verify after settings change', async () => {
    const old = realPhc({ m: 2048, t: 2, p: 2, tagLength: 24, secret: SECRET });
    expect(await hasher.verify(old, SECRET)).toBe(true);
    expect(await hasher.verify(old, 'nope nope nope')).toBe(false);
    const sixteen = realPhc({ tagLength: 16, secret: SECRET });
    expect(await hasher.verify(sixteen, SECRET)).toBe(true);
  });

  it('salts every hash: the same secret never gives the same string, and every salt is unique', async () => {
    const strings = await Promise.all(Array.from({ length: 25 }, () => hasher.hash(SECRET)));
    expect(new Set(strings).size).toBe(25);
    expect(new Set(strings.map((s) => s.split('$')[4])).size).toBe(25);
    for (const s of strings) expect(await hasher.verify(s, SECRET)).toBe(true);
  });

  it('handles unicode secrets, including emoji, combining marks, and a NUL character', async () => {
    for (const secret of ['pässwörd-ünïcode', '日本語のパスワード', '🔐🦊🔐🦊🔐🦊🔐🦊🔐🦊', 'e\u0301-combining', 'nul\u0000inside']) {
      const stored = await hasher.hash(secret);
      expect(await hasher.verify(stored, secret), secret).toBe(true);
      expect(await hasher.verify(stored, `${secret}x`), secret).toBe(false);
    }
  });

  it('hashes the exact characters it is given: it does not normalize, so the caller must (NFC) first', async () => {
    const composed = '\u00e9clair-gateau';
    const decomposed = 'e\u0301clair-gateau';
    expect(composed.normalize('NFD')).toBe(decomposed);
    const stored = await hasher.hash(composed);
    expect(await hasher.verify(stored, composed)).toBe(true);
    expect(await hasher.verify(stored, decomposed)).toBe(false);
  });

  it('handles the longest allowed password (128 code points of 4-byte emoji) and far longer secrets', async () => {
    const longest = '😀'.repeat(128);
    expect([...longest]).toHaveLength(128);
    const stored = await hasher.hash(longest);
    expect(await hasher.verify(stored, longest)).toBe(true);
    expect(await hasher.verify(stored, '😀'.repeat(127))).toBe(false);
    expect(await hasher.verify(stored, `${'😀'.repeat(127)}😁`)).toBe(false);
    const huge = 'x'.repeat(100_000);
    expect(await hasher.verify(await hasher.hash(huge), huge)).toBe(true);
  });

  it('keeps two near-identical long secrets apart (the last character counts)', async () => {
    const a = `${'a'.repeat(127)}b`;
    const b = `${'a'.repeat(127)}c`;
    expect(await hasher.verify(await hasher.hash(a), b)).toBe(false);
  });

  it('runs argon2id with the configured settings, a 16-byte salt, and the secret as the message', async () => {
    const spy = spyCrypto();
    const h = createHasher({ memoryKiB: 1024, passes: 1, parallelism: 1, tagLength: 32 }, asCrypto(spy));
    await h.hash('spy on me please');
    expect(spy.argon2).toHaveBeenCalledTimes(1);
    const [algorithm, params] = spy.argon2.mock.calls[0]!;
    expect(algorithm).toBe('argon2id');
    expect(params).toMatchObject({ memory: 1024, passes: 1, parallelism: 1, tagLength: 32 });
    expect(Buffer.from(params.nonce as Uint8Array)).toHaveLength(16);
    expect(Buffer.from(params.message as Uint8Array).toString('utf8')).toBe('spy on me please');
  });

  it('runs hash and verify off the event loop (async argon2, callback form), so one sign-in cannot freeze the server', async () => {
    const spy = spyCrypto();
    const h = createHasher(TEST_HASH_PARAMS, asCrypto(spy));
    const stored = await h.hash(SECRET);
    await h.verify(stored, SECRET);
    expect(spy.argon2).toHaveBeenCalledTimes(2);
    expect(spy.argon2.mock.calls.every((c) => typeof c[2] === 'function')).toBe(true);
  });
});

describe('verify with a malformed stored string never throws and is false', () => {
  const hasher = createHasher(TEST_HASH_PARAMS);
  const good = realPhc({ secret: SECRET });
  const [, , , , goodSalt, goodTag] = good.split('$') as [string, string, string, string, string, string];

  const cases: Array<[string, string]> = [
    ['empty string', ''],
    ['not a PHC string at all', 'not-a-phc'],
    ['a lone dollar', '$'],
    ['only the algorithm', '$argon2id$'],
    ['no params, salt, or hash', '$argon2id$v=19$'],
    ['truncated after the params', '$argon2id$v=19$m=1024,t=1,p=1$'],
    ['truncated after the salt', `$argon2id$v=19$m=1024,t=1,p=1$${goodSalt}`],
    ['truncated after the salt with a trailing dollar', `$argon2id$v=19$m=1024,t=1,p=1$${goodSalt}$`],
    ['half of a good hash', good.slice(0, good.length / 2)],
    ['a missing leading dollar', good.slice(1)],
    ['an extra trailing segment', `${good}$extra`],
    ['an empty salt', `$argon2id$v=19$m=1024,t=1,p=1$$${goodTag}`],
    ['an empty hash', `$argon2id$v=19$m=1024,t=1,p=1$${goodSalt}$`],
    ['no version segment', `$argon2id$m=1024,t=1,p=1$${goodSalt}$${goodTag}`],
    ['version 16 (the old argon2 version)', good.replace('v=19', 'v=16')],
    ['version 0', good.replace('v=19', 'v=0')],
    ['a non-numeric version', good.replace('v=19', 'v=abc')],
    ['params in the wrong order', good.replace('m=1024,t=1,p=1', 't=1,m=1024,p=1')],
    ['a missing p param', good.replace('m=1024,t=1,p=1', 'm=1024,t=1')],
    ['an extra param', good.replace('m=1024,t=1,p=1', 'm=1024,t=1,p=1,x=1')],
    ['a non-numeric m', good.replace('m=1024', 'm=abc')],
    ['an empty m', good.replace('m=1024', 'm=')],
    ['a negative m', good.replace('m=1024', 'm=-1024')],
    ['a decimal m', good.replace('m=1024', 'm=1024.5')],
    ['an exponent m', good.replace('m=1024', 'm=1e3')],
    ['a hex m', good.replace('m=1024', 'm=0x400')],
    ['a plus-signed m', good.replace('m=1024', 'm=+1024')],
    ['a spaced m', good.replace('m=1024', 'm= 1024')],
    ['m=0', good.replace('m=1024', 'm=0')],
    ['t=0', good.replace('t=1', 't=0')],
    ['p=0', good.replace('p=1', 'p=0')],
    ['m too small for the lane count (below 8 * p)', good.replace('m=1024', 'm=7')],
    ['bad base64 in the salt', good.replace(goodSalt, '!!!!!!!!!!!!!!!!!!!!!!')],
    ['bad base64 in the tag', good.replace(goodTag, '*'.repeat(43))],
    ['junk appended to the tag (a lenient decoder would ignore it)', `${good}*`],
    ['a trailing newline (a lenient decoder would ignore it)', `${good}\n`],
    ['a leading space', ` ${good}`],
    ['URL-safe base64 characters where the salt needs standard ones, and a wrong length', good.replace(goodSalt, 'ab-_cd-_ab-_cd-_ab-_cd')],
    ['a salt that is too short for argon2 (4 bytes)', good.replace(goodSalt, b64(crypto.randomBytes(4)))],
    ['a tag that is too short for argon2 (1 byte)', good.replace(goodTag, b64(crypto.randomBytes(1)))],
    ['the wrong algorithm name', good.replace('$argon2id$', '$argon3id$')],
    ['an uppercase algorithm name', good.replace('$argon2id$', '$ARGON2ID$')],
    ['a bcrypt hash', '$2b$12$C6UzMDM.H6dfI/f/IKcEeO5vTzWw1H1uJb3N0S1oQ1b3sGq8Vq6m2'],
    ['a NUL character in the string', `${good}\u0000`],
    ['a 2 MB string of dollars', '$'.repeat(2_000_000)],
    ['a 2 MB string of junk', 'x'.repeat(2_000_000)],
    ['a 2 MB salt', `$argon2id$v=19$m=1024,t=1,p=1$${'A'.repeat(2_000_000)}$${goodTag}`],
  ];

  it.each(cases)('%s', async (_name, stored) => {
    await expect(hasher.verify(stored, SECRET)).resolves.toBe(false);
  });

  it('is false when the last character of a good hash is cut off (a different tag, so it cannot match)', async () => {
    await expect(hasher.verify(good.slice(0, -1), SECRET)).resolves.toBe(false);
    await expect(hasher.verify(good.slice(0, -2), SECRET)).resolves.toBe(false);
  });

  it('is false for a hash that is a correct argon2i or argon2d hash of the secret (the algorithm is not argon2id)', async () => {
    for (const algorithm of ['argon2i', 'argon2d'] as const) {
      const stored = realPhc({ algorithm, secret: SECRET });
      expect(stored.startsWith(`$${algorithm}$`)).toBe(true);
      await expect(hasher.verify(stored, SECRET), algorithm).resolves.toBe(false);
    }
  });

  it('does not call argon2 at all for a string it can already see is malformed', async () => {
    const spy = spyCrypto();
    const h = createHasher(TEST_HASH_PARAMS, asCrypto(spy));
    for (const [, stored] of cases) await h.verify(stored, SECRET);
    await h.verify(realPhc({ algorithm: 'argon2i' }), SECRET);
    expect(spy.argon2).not.toHaveBeenCalled();
  });

  it('is false (not a throw) for a non-string stored value or a non-string secret reaching it from a bad database row', async () => {
    for (const bad of [undefined, null, 42, {}, []]) {
      await expect(hasher.verify(bad as never, SECRET)).resolves.toBe(false);
    }
  });

  it('is false (not a throw) when the secret is not a string', async () => {
    for (const bad of [undefined, null, 42, {}]) {
      await expect(hasher.verify(good, bad as never)).resolves.toBe(false);
    }
  });
});

describe('verify caps the cost a stored string can ask for (a corrupt or hostile row must not allocate gigabytes)', () => {
  // The cap, pinned here: memory at most 65536 KiB (64 MiB, about 3.4x production), passes at most 10, lanes at most 4.
  it.each([
    ['m=65537,t=1,p=1', 'one KiB over the memory cap'],
    ['m=1048576,t=1,p=1', '1 GiB of memory'],
    ['m=4294967295,t=1,p=1', 'the largest 32-bit memory'],
    ['m=99999999999999999999,t=1,p=1', 'memory beyond Number precision'],
    ['m=1024,t=11,p=1', 'one pass over the passes cap'],
    ['m=1024,t=4294967295,p=1', 'the largest 32-bit pass count'],
    ['m=1024,t=1,p=5', 'one lane over the lane cap'],
    ['m=65536,t=1,p=255', '255 lanes'],
    ['m=1024,t=1,p=16777215', 'the largest lane count'],
    ['m=4294967295,t=4294967295,p=16777215', 'everything at once'],
  ])('rejects %s (%s) without calling argon2', async (params) => {
    const spy = spyCrypto();
    const h = createHasher(TEST_HASH_PARAMS, asCrypto(spy));
    const started = performance.now();
    await expect(h.verify(fakePhc(params), SECRET)).resolves.toBe(false);
    expect(spy.argon2).not.toHaveBeenCalled();
    expect(performance.now() - started).toBeLessThan(1000);
  });

  it('still accepts settings exactly at the caps, so a legitimate future upgrade keeps verifying', async () => {
    const h = createHasher(TEST_HASH_PARAMS);
    expect(await h.verify(realPhc({ m: 65536, t: 1, p: 1, secret: SECRET }), SECRET)).toBe(true);
    expect(await h.verify(realPhc({ m: 64, t: 10, p: 1, secret: SECRET }), SECRET)).toBe(true);
    expect(await h.verify(realPhc({ m: 64, t: 1, p: 4, secret: SECRET }), SECRET)).toBe(true);
  });

  it('accepts the production settings', async () => {
    const h = createHasher(TEST_HASH_PARAMS);
    expect(await h.verify(realPhc({ m: 19456, t: 2, p: 1, secret: SECRET }), SECRET)).toBe(true);
  });

  it('rejects a tag length larger than any real hash would use, without allocating it', async () => {
    const spy = spyCrypto();
    const h = createHasher(TEST_HASH_PARAMS, asCrypto(spy));
    const stored = `$argon2id$v=19$m=1024,t=1,p=1$${b64(crypto.randomBytes(16))}$${b64(crypto.randomBytes(1_000_000))}`;
    await expect(h.verify(stored, SECRET)).resolves.toBe(false);
    expect(spy.argon2).not.toHaveBeenCalled();
  });
});

describe('needsRehash', () => {
  const prod = PROD_HASH_PARAMS;

  it('is true for an m=1024 hash against the production settings', () => {
    expect(needsRehash(realPhc({ m: 1024, t: 2, p: 1 }), prod)).toBe(true);
  });

  it('is false for a hash made with the production settings', () => {
    expect(needsRehash(realPhc({ m: 19456, t: 2, p: 1 }), prod)).toBe(false);
  });

  it('is false for a hash made by createHasher with the same settings (nothing to upgrade)', async () => {
    const stored = await createHasher(TEST_HASH_PARAMS).hash(SECRET);
    expect(needsRehash(stored, TEST_HASH_PARAMS)).toBe(false);
  });

  it('is true when any single setting is lower than the target', () => {
    expect(needsRehash(realPhc({ m: 8192, t: 2, p: 1 }), prod), 'memory').toBe(true);
    expect(needsRehash(realPhc({ m: 19456, t: 1, p: 1 }), prod), 'passes').toBe(true);
    expect(needsRehash(realPhc({ m: 19456, t: 2, p: 1 }), { ...prod, parallelism: 2 }), 'lanes').toBe(true);
    expect(needsRehash(realPhc({ m: 19456, t: 2, p: 1, tagLength: 16 }), prod), 'tag length').toBe(true);
  });

  it('is true when the target was raised (the upgrade path the spec describes)', async () => {
    const stored = await createHasher(TEST_HASH_PARAMS).hash(SECRET);
    expect(needsRehash(stored, { ...TEST_HASH_PARAMS, memoryKiB: 2048 })).toBe(true);
    expect(needsRehash(stored, { ...TEST_HASH_PARAMS, passes: 2 })).toBe(true);
  });

  it('is true for an argon2i or argon2d hash, whatever its settings', () => {
    expect(needsRehash(realPhc({ algorithm: 'argon2i', m: 19456, t: 2, p: 1 }), prod)).toBe(true);
    expect(needsRehash(realPhc({ algorithm: 'argon2d', m: 19456, t: 2, p: 1 }), prod)).toBe(true);
  });

  it('never throws on a malformed string, and says true (it cannot be a current hash)', () => {
    for (const bad of ['', 'not-a-phc', '$', '$argon2id$', '$argon2id$v=19$m=x,t=y,p=z$a$b', fakePhc('m=1e3,t=1,p=1')]) {
      expect(() => needsRehash(bad, prod), bad).not.toThrow();
      expect(needsRehash(bad, prod), bad).toBe(true);
    }
    for (const bad of [undefined, null, 5]) expect(() => needsRehash(bad as never, prod)).not.toThrow();
  });
});

describe('DUMMY_SECRET and verifyDummy', () => {
  // The Hasher gains one method beyond the brief's interface, so the lazy, once-per-hasher dummy hash is
  // reachable and testable: verifyDummy(secret) does one argon2 verify against the hash of DUMMY_SECRET and
  // resolves false. The sign-in code (Task 8) calls it for an unknown username.

  it('is a non-empty string shaped like a real password (10 to 128 code points)', () => {
    expect(typeof DUMMY_SECRET).toBe('string');
    const length = [...DUMMY_SECRET].length;
    expect(length).toBeGreaterThanOrEqual(10);
    expect(length).toBeLessThanOrEqual(128);
  });

  it('hashes nothing when the hasher is created (lazy)', () => {
    const spy = spyCrypto();
    createHasher(TEST_HASH_PARAMS, asCrypto(spy));
    expect(spy.argon2).not.toHaveBeenCalled();
  });

  it('hashes the dummy once per hasher: the first call costs two argon2 runs, every later call one', async () => {
    const spy = spyCrypto();
    const h = createHasher(TEST_HASH_PARAMS, asCrypto(spy));
    await h.verifyDummy('some password');
    expect(spy.argon2).toHaveBeenCalledTimes(2);
    await h.verifyDummy('some password');
    expect(spy.argon2).toHaveBeenCalledTimes(3);
    await h.verifyDummy('another one');
    expect(spy.argon2).toHaveBeenCalledTimes(4);
  });

  it('shares one in-flight dummy hash between concurrent first calls (no thundering herd)', async () => {
    const spy = spyCrypto();
    const h = createHasher(TEST_HASH_PARAMS, asCrypto(spy));
    await Promise.all([h.verifyDummy('a'), h.verifyDummy('b'), h.verifyDummy('c')]);
    // one hash of the dummy plus three verifies
    expect(spy.argon2).toHaveBeenCalledTimes(4);
  });

  it('does not share the dummy between hashers: each computes its own, with its own settings', async () => {
    const spyA = spyCrypto();
    const spyB = spyCrypto();
    const a = createHasher(TEST_HASH_PARAMS, asCrypto(spyA));
    const b = createHasher({ ...TEST_HASH_PARAMS, memoryKiB: 2048 }, asCrypto(spyB));
    await a.verifyDummy('x');
    await b.verifyDummy('x');
    expect(spyA.argon2).toHaveBeenCalledTimes(2);
    expect(spyB.argon2).toHaveBeenCalledTimes(2);
    expect(spyA.argon2.mock.calls.every((c) => c[1].memory === 1024)).toBe(true);
    expect(spyB.argon2.mock.calls.every((c) => c[1].memory === 2048)).toBe(true);
  });

  it('really hashes DUMMY_SECRET: the dummy hash computed is a valid hash of it', async () => {
    const spy = spyCrypto();
    const h = createHasher(TEST_HASH_PARAMS, asCrypto(spy));
    await h.verifyDummy('x');
    const [algorithm, params] = spy.argon2.mock.calls[0]!;
    expect(algorithm).toBe('argon2id');
    expect(Buffer.from(params.message as Uint8Array).toString('utf8')).toBe(DUMMY_SECRET);
  });

  it('always resolves false, even for the dummy secret itself, so an unknown username can never sign in', async () => {
    const h = createHasher(TEST_HASH_PARAMS);
    await expect(h.verifyDummy('anything at all')).resolves.toBe(false);
    await expect(h.verifyDummy(DUMMY_SECRET)).resolves.toBe(false);
    await expect(h.verifyDummy('')).resolves.toBe(false);
  });

  it('costs about the same as a real verify: one argon2 run with the same settings as a normal verify', async () => {
    const spy = spyCrypto();
    const h = createHasher(TEST_HASH_PARAMS, asCrypto(spy));
    const stored = await h.hash(SECRET);
    await h.verifyDummy('warm up');
    spy.argon2.mockClear();
    await h.verify(stored, 'wrong password!!');
    const real = spy.argon2.mock.calls.map((c) => ({ ...c[1], message: undefined, nonce: undefined }));
    spy.argon2.mockClear();
    await h.verifyDummy('wrong password!!');
    const dummy = spy.argon2.mock.calls.map((c) => ({ ...c[1], message: undefined, nonce: undefined }));
    expect(dummy).toHaveLength(1);
    expect(dummy).toEqual(real);
  });
});

// One slow test: the real production settings (19 MiB, 2 passes). Everything above uses cheap settings.
describe('production settings', () => {
  it('writes $argon2id$v=19$m=19456,t=2,p=1$ and verifies with those settings', { timeout: 20_000 }, async () => {
    const hasher = createHasher(PROD_HASH_PARAMS);
    const stored = await hasher.hash(SECRET);
    expect(stored.startsWith('$argon2id$v=19$m=19456,t=2,p=1$')).toBe(true);
    expect(stored).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/);
    expect(needsRehash(stored, PROD_HASH_PARAMS)).toBe(false);
    expect(await hasher.verify(stored, SECRET)).toBe(true);
    expect(await hasher.verify(stored, 'correct horse batterz')).toBe(false);
  });
});
