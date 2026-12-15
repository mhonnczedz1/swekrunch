// @vitest-environment node
import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { newRecoveryCode } from './recovery.ts';
import { loadKey, seal, unseal } from './seal.ts';
import { TEST_KEY } from '../testing/harness.ts';

const KEY = TEST_KEY();
const AAD = 'user:u1';
const PLAINTEXT = 'sup3r-s3cret-plaintext-0123';

const realRandom = (n: number) => crypto.randomBytes(n);
/** A byte source that returns n bytes counting up from `start`. */
const counting = (start = 1) => vi.fn((n: number) => Uint8Array.from({ length: n }, (_, i) => (start + i) & 255));

const dec = (s: string) => Buffer.from(s, 'base64url');
const enc = (b: Uint8Array) => Buffer.from(b).toString('base64url');

/** Splits `v1.<nonce>.<ciphertext+tag>` into decoded parts. */
function parts(sealed: string) {
  const [version, nonce, body] = sealed.split('.');
  return { version: version!, nonce: dec(nonce!), body: dec(body!) };
}
function join(version: string, nonce: Uint8Array, body: Uint8Array) {
  return `${version}.${enc(nonce)}.${enc(body)}`;
}

/** Runs fn, which must throw an Error, and returns it. */
function thrown(fn: () => unknown): Error {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(Error);
    return e as Error;
  }
  throw new Error('expected the call to throw');
}

function expectNoLeak(err: Error, secrets: string[]) {
  const text = `${err.message}\n${err.stack ?? ''}\n${String(err)}`;
  for (const secret of secrets) expect(text).not.toContain(secret);
}

describe('TEST_KEY (the harness)', () => {
  it('is a fixed 32-byte key, the same each time, and different for different seeds', () => {
    expect(TEST_KEY()).toHaveLength(32);
    expect(Buffer.from(TEST_KEY())).toEqual(Buffer.from(TEST_KEY()));
    expect(Buffer.from(TEST_KEY(1))).not.toEqual(Buffer.from(TEST_KEY(2)));
    expect(Buffer.from(TEST_KEY())).toEqual(Buffer.from(TEST_KEY(0)));
  });
});

describe('loadKey', () => {
  const key32 = crypto.randomBytes(32);
  const good = key32.toString('base64');

  it('decodes a base64 string of exactly 32 bytes into those bytes', () => {
    const key = loadKey(good);
    expect(key).toBeInstanceOf(Uint8Array);
    expect(key).toHaveLength(32);
    expect(Buffer.from(key)).toEqual(key32);
  });

  it('tolerates surrounding whitespace, which env files often carry', () => {
    expect(Buffer.from(loadKey(`  ${good}\n`))).toEqual(key32);
  });

  it('round-trips with seal and unseal', () => {
    const key = loadKey(good);
    expect(unseal(key, seal(key, 'hello', AAD, realRandom), AAD)).toBe('hello');
  });

  it.each([
    ['a missing key (undefined)', undefined],
    ['an empty string', ''],
    ['only whitespace', '   \n'],
    ['0 bytes of valid base64', Buffer.alloc(0).toString('base64')],
    ['31 bytes', crypto.randomBytes(31).toString('base64')],
    ['33 bytes', crypto.randomBytes(33).toString('base64')],
    ['16 bytes (an AES-128 key)', crypto.randomBytes(16).toString('base64')],
    ['64 bytes', crypto.randomBytes(64).toString('base64')],
    ['non-base64 text', 'this is definitely not base64!!!'],
    ['only punctuation', '!!!!'],
    ['a 32-byte key with one character swapped for "*" (a lenient decoder would skip it)', `${good.slice(0, 10)}*${good.slice(11)}`],
    ['a 32-byte key with a space inside it', `${good.slice(0, 10)} ${good.slice(10)}`],
    ['the hex form of 32 bytes (64 characters)', crypto.randomBytes(32).toString('hex')],
    ['32 raw characters that are not base64', 'k'.repeat(16) + '$'.repeat(16)],
  ])('throws for %s', (_name, input) => {
    expect(() => loadKey(input)).toThrow();
  });

  it('names the setting and the size in its message, so a deploy failure is easy to fix', () => {
    for (const bad of [undefined, '', crypto.randomBytes(31).toString('base64'), 'not base64!!']) {
      const err = thrown(() => loadKey(bad));
      expect(err.message).toMatch(/RECOVERY_CODE_KEY/);
      expect(err.message).toMatch(/32 bytes/);
    }
  });

  it('never puts the offending key material in the message', () => {
    const k31 = crypto.randomBytes(31).toString('base64');
    const k33 = crypto.randomBytes(33).toString('base64');
    const junk = 'this-is-not-base64-but-secret-looking!!';
    for (const bad of [k31, k33, junk]) expectNoLeak(thrown(() => loadKey(bad)), [bad, bad.slice(0, 12)]);
  });
});

describe('seal output format', () => {
  it('is v1.<nonce>.<ciphertext+tag>, three base64url segments with no padding', () => {
    const sealed = seal(KEY, PLAINTEXT, AAD, counting());
    expect(sealed).toMatch(/^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
    expect(sealed.split('.')).toHaveLength(3);
    expect(sealed).not.toContain('=');
  });

  it('carries a 12-byte nonce, taken from the random source, and a ciphertext of plaintext length plus a 16-byte tag', () => {
    const random = counting(7);
    const sealed = seal(KEY, PLAINTEXT, AAD, random);
    expect(random).toHaveBeenCalledTimes(1);
    expect(random).toHaveBeenCalledWith(12);
    const { nonce, body } = parts(sealed);
    expect(nonce).toHaveLength(12);
    expect([...nonce]).toEqual(Array.from({ length: 12 }, (_, i) => 7 + i));
    expect(body).toHaveLength(Buffer.byteLength(PLAINTEXT, 'utf8') + 16);
  });

  it('is real AES-256-GCM: Node can decrypt it with the key, the nonce, and the AAD', () => {
    const sealed = seal(KEY, PLAINTEXT, AAD, counting());
    const { nonce, body } = parts(sealed);
    const decipher = crypto.createDecipheriv('aes-256-gcm', KEY, nonce);
    decipher.setAAD(Buffer.from(AAD, 'utf8'));
    decipher.setAuthTag(body.subarray(body.length - 16));
    const out = Buffer.concat([decipher.update(body.subarray(0, body.length - 16)), decipher.final()]);
    expect(out.toString('utf8')).toBe(PLAINTEXT);
  });

  it('can unseal what Node encrypted itself (interop in the other direction)', () => {
    const nonce = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', KEY, nonce);
    cipher.setAAD(Buffer.from('user:other', 'utf8'));
    const ct = Buffer.concat([cipher.update('made by node', 'utf8'), cipher.final()]);
    const sealed = join('v1', nonce, Buffer.concat([ct, cipher.getAuthTag()]));
    expect(unseal(KEY, sealed, 'user:other')).toBe('made by node');
  });

  it('does not contain the plaintext, or the key, in clear', () => {
    const sealed = seal(KEY, PLAINTEXT, AAD, realRandom);
    expect(sealed).not.toContain(PLAINTEXT);
    expect(sealed).not.toContain(enc(Buffer.from(PLAINTEXT)));
    expect(sealed).not.toContain(enc(KEY));
  });

  it('is fully determined by its inputs and the random source', () => {
    expect(seal(KEY, PLAINTEXT, AAD, counting(9))).toBe(seal(KEY, PLAINTEXT, AAD, counting(9)));
    expect(seal(KEY, PLAINTEXT, AAD, counting(9))).not.toBe(seal(KEY, PLAINTEXT, AAD, counting(10)));
  });

  it('does not modify the key it is given', () => {
    const key = TEST_KEY(5);
    const before = Buffer.from(key);
    unseal(key, seal(key, 'x', AAD, realRandom), AAD);
    expect(Buffer.from(key)).toEqual(before);
  });
});

describe('seal and unseal round trip', () => {
  it('round-trips a recovery code, the real use', () => {
    const code = newRecoveryCode(realRandom);
    expect(unseal(KEY, seal(KEY, code, 'user:u1', realRandom), 'user:u1')).toBe(code);
  });

  it.each([
    ['an empty string', ''],
    ['one character', 'x'],
    ['unicode', 'pässwörd 日本語 🔐🦊 é'],
    ['a NUL character', 'a\u0000b'],
    ['newlines and quotes', 'line1\nline2 "quoted" \'single\' \\'],
    ['a long text (200 KB)', 'long-text-'.repeat(20_000)],
    ['text that looks like a sealed string', 'v1.AAAA.BBBB'],
  ])('round-trips %s', (_name, text) => {
    expect(unseal(KEY, seal(KEY, text, AAD, realRandom), AAD)).toBe(text);
  });

  it('round-trips with an empty AAD and a unicode AAD', () => {
    expect(unseal(KEY, seal(KEY, 'x', '', realRandom), '')).toBe('x');
    expect(unseal(KEY, seal(KEY, 'x', 'user:é日🦊', realRandom), 'user:é日🦊')).toBe('x');
  });

  it('round-trips under many different keys', () => {
    for (let seed = 0; seed < 20; seed++) {
      const key = TEST_KEY(seed);
      expect(unseal(key, seal(key, `text ${seed}`, AAD, realRandom), AAD)).toBe(`text ${seed}`);
    }
  });
});

describe('seal never reuses a nonce', () => {
  it('draws a fresh nonce on every call with the real random source: 2000 seals, 2000 distinct nonces and outputs', () => {
    const sealed = Array.from({ length: 2000 }, () => seal(KEY, PLAINTEXT, AAD, realRandom));
    expect(new Set(sealed.map((s) => s.split('.')[1])).size).toBe(2000);
    expect(new Set(sealed).size).toBe(2000);
    expect(new Set(sealed.map((s) => s.split('.')[2])).size).toBe(2000);
  });

  it('calls the random source once per seal, not once at start up', () => {
    const random = vi.fn(realRandom);
    seal(KEY, 'a', AAD, random);
    seal(KEY, 'a', AAD, random);
    seal(KEY, 'a', AAD, random);
    expect(random).toHaveBeenCalledTimes(3);
  });

  it('refuses a random source that returns the wrong number of bytes, rather than using a short nonce', () => {
    expect(() => seal(KEY, 'x', AAD, () => new Uint8Array(11))).toThrow();
    expect(() => seal(KEY, 'x', AAD, () => new Uint8Array(0))).toThrow();
  });
});

describe('unseal rejects anything that is not exactly what seal made', () => {
  const sealed = seal(KEY, PLAINTEXT, AAD, counting());
  const { nonce, body } = parts(sealed);

  it('rejects the wrong AAD, and any near miss of it', () => {
    for (const aad of ['user:u2', 'user:u', 'user:u1 ', ' user:u1', 'USER:U1', 'user:u10', '', 'u1', 'user:u1\u0000']) {
      expect(() => unseal(KEY, sealed, aad), JSON.stringify(aad)).toThrow();
    }
  });

  it('binds the AAD: a code sealed for one user cannot be moved to another row', () => {
    const forU1 = seal(KEY, 'RECOVERYCODE1', 'user:u1', realRandom);
    expect(() => unseal(KEY, forU1, 'user:u2')).toThrow();
    expect(unseal(KEY, forU1, 'user:u1')).toBe('RECOVERYCODE1');
  });

  it('rejects a different key, including a key that differs in a single bit', () => {
    expect(() => unseal(TEST_KEY(1), sealed, AAD)).toThrow();
    const oneBit = Uint8Array.from(KEY);
    oneBit[31] = oneBit[31]! ^ 1;
    expect(() => unseal(oneBit, sealed, AAD)).toThrow();
    const allZero = new Uint8Array(32);
    expect(() => unseal(allZero, sealed, AAD)).toThrow();
  });

  it('rejects a flipped bit in every single byte of the nonce', () => {
    for (let i = 0; i < nonce.length; i++) {
      const bad = Buffer.from(nonce);
      bad[i] = bad[i]! ^ 0x01;
      expect(() => unseal(KEY, join('v1', bad, body), AAD), `nonce byte ${i}`).toThrow();
    }
  });

  it('rejects a flipped bit in every single byte of the ciphertext, and every byte of the tag', () => {
    expect(body.length).toBeGreaterThan(16);
    for (let i = 0; i < body.length; i++) {
      for (const mask of [0x01, 0x80]) {
        const bad = Buffer.from(body);
        bad[i] = bad[i]! ^ mask;
        expect(() => unseal(KEY, join('v1', nonce, bad), AAD), `body byte ${i} ^ ${mask}`).toThrow();
      }
    }
  });

  it('rejects the version prefix being anything but v1', () => {
    const rest = sealed.slice(3);
    for (const prefix of ['v2.', 'v0.', 'V1.', 'v1 .', 'v.', '.', 'v11.', 'v1..', '']) {
      expect(() => unseal(KEY, prefix + rest, AAD), JSON.stringify(prefix)).toThrow();
    }
    expect(() => unseal(KEY, `v2.${rest}`, AAD)).toThrow();
  });

  it('rejects the wrong number of segments', () => {
    const [v, n, b] = sealed.split('.') as [string, string, string];
    for (const bad of [`${v}.${n}`, `${v}.${n}.${b}.extra`, `${v}.${n}.${b}.`, `${v}`, `${n}.${b}`, `${v}..${b}`, `${v}.${n}.`, `.${n}.${b}`]) {
      expect(() => unseal(KEY, bad, AAD), bad).toThrow();
    }
  });

  it('rejects every truncation of a valid sealed string, from empty up to one character short', () => {
    for (let len = 0; len < sealed.length; len++) {
      expect(() => unseal(KEY, sealed.slice(0, len), AAD), `length ${len}`).toThrow();
    }
  });

  it('rejects a ciphertext with the tag cut off or only part of the tag', () => {
    for (const cut of [1, 8, 15, 16, body.length]) {
      expect(() => unseal(KEY, join('v1', nonce, body.subarray(0, body.length - cut)), AAD), `cut ${cut}`).toThrow();
    }
  });

  it('rejects a nonce of the wrong length (11 and 13 bytes, and empty)', () => {
    for (const bad of [nonce.subarray(0, 11), Buffer.concat([nonce, Buffer.from([0])]), Buffer.alloc(0)]) {
      expect(() => unseal(KEY, join('v1', bad, body), AAD), `nonce length ${bad.length}`).toThrow();
    }
  });

  it('rejects extra bytes added to the end', () => {
    expect(() => unseal(KEY, join('v1', nonce, Buffer.concat([body, Buffer.from([0])])), AAD)).toThrow();
    expect(() => unseal(KEY, `${sealed}AA`, AAD)).toThrow();
  });

  it('rejects the nonce of one seal combined with the ciphertext of another, and swapped segments', () => {
    const other = seal(KEY, PLAINTEXT, AAD, counting(100));
    const o = parts(other);
    expect(() => unseal(KEY, join('v1', nonce, o.body), AAD)).toThrow();
    expect(() => unseal(KEY, join('v1', o.nonce, body), AAD)).toThrow();
    expect(() => unseal(KEY, `v1.${enc(body)}.${enc(nonce)}`, AAD)).toThrow();
  });

  it('rejects text that is not base64url in either segment', () => {
    const [v, n, b] = sealed.split('.') as [string, string, string];
    for (const bad of [`${v}.${n}*.${b}`, `${v}.${n}.${b}*`, `${v}.${n}.${b}=`, `${v}.${n}=.${b}`, `${v}.${n}.${b}\n`, ` ${sealed}`, `${sealed} `, `${v}.${n}.${b.replace(/[A-Za-z0-9]/, '+')}`]) {
      expect(() => unseal(KEY, bad, AAD), JSON.stringify(bad)).toThrow();
    }
  });

  it('rejects empty, junk, and non-string input without crashing the process', () => {
    for (const bad of ['', 'x', '....', 'v1', 'not sealed at all', 'v1.AAAA.BBBB', '\u0000', 'x'.repeat(1_000_000)]) {
      expect(() => unseal(KEY, bad, AAD), bad.slice(0, 20)).toThrow();
    }
    for (const bad of [undefined, null, 5, {}, []]) {
      expect(() => unseal(KEY, bad as never, AAD)).toThrow();
    }
  });

  it('rejects a key that is not 32 bytes, in both seal and unseal', () => {
    for (const len of [0, 16, 24, 31, 33, 64]) {
      const bad = new Uint8Array(len);
      expect(() => seal(bad, 'x', AAD, realRandom), `seal ${len}`).toThrow();
      expect(() => unseal(bad, sealed, AAD), `unseal ${len}`).toThrow();
    }
  });

  it('still opens the untouched string after all of that (the checks above are not just always throwing)', () => {
    expect(unseal(KEY, sealed, AAD)).toBe(PLAINTEXT);
    expect(unseal(KEY, join('v1', nonce, body), AAD)).toBe(PLAINTEXT);
  });
});

describe('unseal errors do not leak', () => {
  const sealed = seal(KEY, PLAINTEXT, AAD, counting());
  const { nonce, body } = parts(sealed);
  const keyForms = [enc(KEY), Buffer.from(KEY).toString('base64'), Buffer.from(KEY).toString('hex')];
  const secrets = [PLAINTEXT, ...keyForms, enc(Buffer.from(PLAINTEXT)), Buffer.from(PLAINTEXT).toString('hex')];

  const tampered = Buffer.from(body);
  tampered[0] = tampered[0]! ^ 1;

  const failures: Array<[string, () => unknown]> = [
    ['wrong AAD', () => unseal(KEY, sealed, 'user:u2')],
    ['wrong key', () => unseal(TEST_KEY(9), sealed, AAD)],
    ['flipped ciphertext byte', () => unseal(KEY, join('v1', nonce, tampered), AAD)],
    ['flipped nonce byte', () => unseal(KEY, join('v1', Buffer.concat([Buffer.from([nonce[0]! ^ 1]), nonce.subarray(1)]), body), AAD)],
    ['v2 prefix', () => unseal(KEY, `v2${sealed.slice(2)}`, AAD)],
    ['truncated', () => unseal(KEY, sealed.slice(0, 20), AAD)],
    ['empty', () => unseal(KEY, '', AAD)],
    ['junk', () => unseal(KEY, 'not sealed', AAD)],
    ['short key', () => unseal(new Uint8Array(31), sealed, AAD)],
  ];

  it.each(failures)('%s: the message has no plaintext, no key, and no sealed segments', (_name, run) => {
    const err = thrown(run);
    expectNoLeak(err, [...secrets, enc(nonce), enc(body)]);
    expect(err.message.length).toBeGreaterThan(0);
  });

  it('gives the same message for every authentication failure, so errors are not an oracle', () => {
    const messages = [failures[0]!, failures[1]!, failures[2]!, failures[3]!].map(([, run]) => thrown(run).message);
    expect(new Set(messages).size).toBe(1);
  });

  it('seal failures do not leak either: a bad key or a bad random source does not echo the plaintext or key', () => {
    const short = new Uint8Array(31).fill(7);
    const err1 = thrown(() => seal(short, PLAINTEXT, AAD, realRandom));
    expectNoLeak(err1, [PLAINTEXT, enc(short), Buffer.from(short).toString('base64'), Buffer.from(short).toString('hex')]);
    const err2 = thrown(() => seal(KEY, PLAINTEXT, AAD, () => new Uint8Array(3)));
    expectNoLeak(err2, [PLAINTEXT, ...keyForms]);
  });
});
