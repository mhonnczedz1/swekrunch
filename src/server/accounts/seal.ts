// AES-256-GCM sealing for the recovery code at rest: `v1.<nonce>.<ciphertext+tag>`, base64url.
import { createCipheriv, createDecipheriv } from 'node:crypto';

const KEY_BYTES = 32;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const SEGMENT = /^[A-Za-z0-9_-]+$/;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const KEY_PROBLEM = `RECOVERY_CODE_KEY must be base64 for exactly ${KEY_BYTES} bytes (for example: openssl rand -base64 ${KEY_BYTES}).`;
const UNSEAL_PROBLEM = 'The sealed value could not be opened.';

/** Decodes the key from the environment. Throws, without echoing the value, unless it is exactly 32 bytes. */
export function loadKey(b64: string | undefined): Uint8Array {
  const text = typeof b64 === 'string' ? b64.trim() : '';
  if (!BASE64.test(text)) throw new Error(KEY_PROBLEM);
  const key = Buffer.from(text, 'base64');
  if (key.length !== KEY_BYTES || key.toString('base64') !== text) throw new Error(KEY_PROBLEM);
  return new Uint8Array(key);
}

function checkKey(key: Uint8Array): void {
  if (!(key instanceof Uint8Array) || key.length !== KEY_BYTES) throw new Error(`The sealing key must be exactly ${KEY_BYTES} bytes.`);
}

/** `aad` binds the value to its row (for example `user:<id>`), so it can't be moved to another account. */
export function seal(key: Uint8Array, plaintext: string, aad: string, random: (n: number) => Uint8Array): string {
  checkKey(key);
  const nonce = random(NONCE_BYTES);
  if (nonce.length !== NONCE_BYTES) throw new Error('The random source returned the wrong number of bytes.');
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final(), cipher.getAuthTag()]);
  return `v1.${Buffer.from(nonce).toString('base64url')}.${body.toString('base64url')}`;
}

/** Throws one generic error for every kind of failure, so errors can't act as an oracle or leak anything. */
export function unseal(key: Uint8Array, sealed: string, aad: string): string {
  checkKey(key);
  if (typeof sealed !== 'string') throw new Error(UNSEAL_PROBLEM);
  const parts = sealed.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') throw new Error(UNSEAL_PROBLEM);
  const [, nonceText, bodyText] = parts as [string, string, string];
  if (!SEGMENT.test(nonceText) || !SEGMENT.test(bodyText)) throw new Error(UNSEAL_PROBLEM);
  const nonce = Buffer.from(nonceText, 'base64url');
  const body = Buffer.from(bodyText, 'base64url');
  if (nonce.length !== NONCE_BYTES || body.length < TAG_BYTES) throw new Error(UNSEAL_PROBLEM);
  if (nonce.toString('base64url') !== nonceText || body.toString('base64url') !== bodyText) throw new Error(UNSEAL_PROBLEM);
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, nonce);
    decipher.setAAD(Buffer.from(aad, 'utf8'));
    decipher.setAuthTag(body.subarray(body.length - TAG_BYTES));
    return Buffer.concat([decipher.update(body.subarray(0, body.length - TAG_BYTES)), decipher.final()]).toString('utf8');
  } catch {
    throw new Error(UNSEAL_PROBLEM);
  }
}
