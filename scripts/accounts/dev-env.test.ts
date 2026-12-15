// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { writeDevEnv } from './dev-env.mjs';

let base: string;
let dir: string;

beforeEach(() => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), 'swk-devenv-'));
  dir = path.join(base, 'swekrunch-accounts-and-sync');
  fs.mkdirSync(dir);
});
afterEach(() => fs.rmSync(base, { recursive: true, force: true }));

describe('accounts:dev-env', () => {
  it('writes .env.local with the local database, a 32-byte key, and this worktree origin', () => {
    const r = writeDevEnv(dir, {});
    expect(r.created).toBe(true);
    const text = fs.readFileSync(path.join(dir, '.env.local'), 'utf8');
    const lines = Object.fromEntries(
      text.split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
    );
    expect(lines.DATABASE_URL).toBe('file:.data/accounts.db');
    expect(Buffer.from(lines.RECOVERY_CODE_KEY!, 'base64')).toHaveLength(32);
    expect(lines.SWK_SITE_ORIGIN).toBe('http://127.0.0.1:4150');
  });

  it('leaves an existing file unchanged and says it exists', () => {
    writeDevEnv(dir, {});
    const file = path.join(dir, '.env.local');
    const before = fs.readFileSync(file, 'utf8');
    const r = writeDevEnv(dir, {});
    expect(r.created).toBe(false);
    expect(r.message).toMatch(/exists/);
    expect(fs.readFileSync(file, 'utf8')).toBe(before);
  });

  it('generates a different key each time', () => {
    const other = path.join(base, 'swekrunch-content');
    fs.mkdirSync(other);
    writeDevEnv(dir, {});
    writeDevEnv(other, {});
    const key = (d: string) => /RECOVERY_CODE_KEY=(.*)/.exec(fs.readFileSync(path.join(d, '.env.local'), 'utf8'))![1];
    expect(key(dir)).not.toBe(key(other));
  });
});
