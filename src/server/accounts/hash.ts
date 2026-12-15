// Password and recovery-code hashing: argon2id from Node's built-in crypto, stored as PHC strings.
import nodeCrypto, { randomBytes, timingSafeEqual } from 'node:crypto';

export interface HashParams {
  memoryKiB: number;
  passes: number;
  parallelism: number;
  tagLength: number;
}

export interface Hasher {
  hash(secret: string): Promise<string>;
  /** Reads the settings from the stored string. A malformed or hostile string is `false`, never a throw. */
  verify(stored: string, secret: string): Promise<boolean>;
  /** One argon2 verify against the hash of DUMMY_SECRET, so an unknown username costs the same as a known one. Always false. */
  verifyDummy(secret: string): Promise<boolean>;
}

/** The OWASP baseline: 19 MiB, 2 passes, 1 lane, 32-byte tag. */
export const PROD_HASH_PARAMS: HashParams = { memoryKiB: 19456, passes: 2, parallelism: 1, tagLength: 32 };

/** Shaped like a real password. It is hashed once per hasher and checked against when a username is unknown. */
export const DUMMY_SECRET = 'swekrunch-dummy-password-for-unknown-usernames';

/** The most a stored string may ask of us. A corrupt or hostile row must not allocate gigabytes. */
const MAX = { memoryKiB: 65536, passes: 10, parallelism: 4, saltBytes: 64, tagBytes: 64, stringLength: 400 } as const;
const MIN = { saltBytes: 8, tagBytes: 4 } as const;

type CryptoLike = Pick<typeof nodeCrypto, 'argon2'>;

/** Throws at boot, not on the first sign-up, when this Node has no built-in argon2. */
export function assertArgon2Available(cryptoImpl: CryptoLike = nodeCrypto, nodeVersion: string = process.versions.node): void {
  if (typeof (cryptoImpl as { argon2?: unknown }).argon2 !== 'function') {
    throw new Error(
      `Accounts need Node 24.7 or newer: crypto.argon2 is missing in Node ${nodeVersion}. Pick a newer Node version for the deployment.`,
    );
  }
}

const b64 = (buf: Uint8Array) => Buffer.from(buf).toString('base64').replace(/=+$/, '');

interface Parsed {
  algorithm: string;
  memoryKiB: number;
  passes: number;
  parallelism: number;
  salt: Buffer;
  tag: Buffer;
}

const BASE64_NO_PAD = /^[A-Za-z0-9+/]+$/;
const PARAMS = /^m=([1-9]\d{0,9}),t=([1-9]\d{0,9}),p=([1-9]\d{0,9})$/;

/** Strict decode: standard base64 without padding, canonical, and within the byte limits. */
function decode(text: string, min: number, max: number): Buffer | null {
  if (!BASE64_NO_PAD.test(text) || text.length % 4 === 1) return null;
  const buf = Buffer.from(text, 'base64');
  if (buf.length < min || buf.length > max || b64(buf) !== text) return null;
  return buf;
}

/** Parses `$argon2id$v=19$m=..,t=..,p=..$<salt>$<tag>`. Null for anything off-spec or over the cost caps. */
function parse(stored: unknown): Parsed | null {
  if (typeof stored !== 'string' || stored.length > MAX.stringLength) return null;
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== '') return null;
  const [, algorithm, version, params, saltText, tagText] = parts as [string, string, string, string, string, string];
  if (!['argon2id', 'argon2i', 'argon2d'].includes(algorithm) || version !== 'v=19') return null;
  const match = PARAMS.exec(params);
  if (!match) return null;
  const memoryKiB = Number(match[1]);
  const passes = Number(match[2]);
  const parallelism = Number(match[3]);
  if (memoryKiB > MAX.memoryKiB || passes > MAX.passes || parallelism > MAX.parallelism) return null;
  if (memoryKiB < 8 * parallelism) return null;
  const salt = decode(saltText, MIN.saltBytes, MAX.saltBytes);
  const tag = decode(tagText, MIN.tagBytes, MAX.tagBytes);
  if (!salt || !tag) return null;
  return { algorithm, memoryKiB, passes, parallelism, salt, tag };
}

export function createHasher(params: HashParams = PROD_HASH_PARAMS, cryptoImpl: CryptoLike = nodeCrypto): Hasher {
  assertArgon2Available(cryptoImpl);

  const argon2 = (secret: string, salt: Uint8Array, p: HashParams): Promise<Buffer> =>
    new Promise((resolve, reject) => {
      try {
        cryptoImpl.argon2(
          'argon2id',
          {
            message: Buffer.from(secret, 'utf8'),
            nonce: salt,
            memory: p.memoryKiB,
            passes: p.passes,
            parallelism: p.parallelism,
            tagLength: p.tagLength,
          },
          (err, key) => (err ? reject(err) : resolve(key)),
        );
      } catch (err) {
        reject(err);
      }
    });

  async function hash(secret: string): Promise<string> {
    const salt = randomBytes(16);
    const tag = await argon2(secret, salt, params);
    return `$argon2id$v=19$m=${params.memoryKiB},t=${params.passes},p=${params.parallelism}$${b64(salt)}$${b64(tag)}`;
  }

  async function verify(stored: string, secret: string): Promise<boolean> {
    if (typeof secret !== 'string') return false;
    const parsed = parse(stored);
    if (!parsed || parsed.algorithm !== 'argon2id') return false;
    try {
      const computed = await argon2(secret, parsed.salt, {
        memoryKiB: parsed.memoryKiB,
        passes: parsed.passes,
        parallelism: parsed.parallelism,
        tagLength: parsed.tag.length,
      });
      return timingSafeEqual(computed, parsed.tag);
    } catch {
      return false;
    }
  }

  let dummy: Promise<string> | undefined;
  async function verifyDummy(secret: string): Promise<boolean> {
    dummy ??= hash(DUMMY_SECRET);
    let stored: string;
    try {
      stored = await dummy;
    } catch {
      dummy = undefined; // try again next time instead of caching a failure
      return false;
    }
    await verify(stored, secret);
    return false;
  }

  return { hash, verify, verifyDummy };
}

/** True when the stored hash is weaker than `params`, or isn't a well-formed argon2id hash at all. Never throws. */
export function needsRehash(stored: string, params: HashParams): boolean {
  const parsed = parse(stored);
  if (!parsed || parsed.algorithm !== 'argon2id') return true;
  return (
    parsed.memoryKiB < params.memoryKiB ||
    parsed.passes < params.passes ||
    parsed.parallelism < params.parallelism ||
    parsed.tag.length < params.tagLength
  );
}
