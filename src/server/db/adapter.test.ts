// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openDb, type Db } from './adapter.ts';
import { dbConfigFromEnv } from './env.ts';

let dir: string;
let db: Db | undefined;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swk-db-'));
});
afterEach(() => {
  db?.close();
  db = undefined;
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('openDb with a file database', () => {
  it('round-trips a row with ? arguments and returns integers as numbers', async () => {
    db = await openDb({ url: `file:${path.join(dir, 'a.db')}` });
    await db.execute({ sql: 'create table t (id integer primary key, name text, n integer)' });
    const w = await db.execute({ sql: 'insert into t (name, n) values (?, ?)', args: ['ada', 42] });
    expect(w.rowsAffected).toBe(1);
    const r = await db.execute({ sql: 'select id, name, n from t where name = ?', args: ['ada'] });
    expect(r.rows).toEqual([{ id: 1, name: 'ada', n: 42 }]);
    expect(typeof r.rows[0]!.n).toBe('number');
  });

  it('rolls back the whole batch when a later statement fails', async () => {
    db = await openDb({ url: `file:${path.join(dir, 'b.db')}` });
    await db.execute({ sql: 'create table t (id integer primary key, name text unique)' });
    await expect(
      db.batch([
        { sql: 'insert into t (name) values (?)', args: ['x'] },
        { sql: 'insert into nope (name) values (?)', args: ['y'] },
      ]),
    ).rejects.toThrow();
    const r = await db.execute({ sql: 'select count(*) as c from t' });
    expect(r.rows[0]!.c).toBe(0);
  });

  it('commits a batch that succeeds and returns one result per statement', async () => {
    db = await openDb({ url: ':memory:' });
    await db.execute({ sql: 'create table t (id integer primary key)' });
    const rs = await db.batch([{ sql: 'insert into t default values' }, { sql: 'insert into t default values' }]);
    expect(rs.map((r) => r.rowsAffected)).toEqual([1, 1]);
  });
});

describe('openDb scheme routing', () => {
  const fakeClient = { execute: vi.fn(), batch: vi.fn(), close: vi.fn() };
  function loaders() {
    const node = vi.fn(async () => ({ createClient: () => fakeClient }) as never);
    const web = vi.fn(async () => ({ createClient: () => fakeClient }) as never);
    return { node, web };
  }

  it('uses only the web loader for libsql: URLs', async () => {
    const l = loaders();
    await openDb({ url: 'libsql://x.turso.io', authToken: 't' }, l);
    expect(l.web).toHaveBeenCalledTimes(1);
    expect(l.node).not.toHaveBeenCalled();
  });

  it('uses only the web loader for https: URLs', async () => {
    const l = loaders();
    await openDb({ url: 'https://x.turso.io' }, l);
    expect(l.web).toHaveBeenCalledTimes(1);
    expect(l.node).not.toHaveBeenCalled();
  });

  it('uses only the node loader for :memory:', async () => {
    const l = loaders();
    await openDb({ url: ':memory:' }, l);
    expect(l.node).toHaveBeenCalledTimes(1);
    expect(l.web).not.toHaveBeenCalled();
  });

  it('uses only the node loader for file: URLs', async () => {
    const l = loaders();
    await openDb({ url: 'file:x.db' }, l);
    expect(l.node).toHaveBeenCalledTimes(1);
    expect(l.web).not.toHaveBeenCalled();
  });

  it('throws naming the scheme for anything else', async () => {
    const l = loaders();
    await expect(openDb({ url: 'postgres://x' }, l)).rejects.toThrow(/postgres/);
    expect(l.node).not.toHaveBeenCalled();
    expect(l.web).not.toHaveBeenCalled();
  });
});

describe('dbConfigFromEnv', () => {
  it('prefers DATABASE_URL and DATABASE_AUTH_TOKEN over the Turso names', () => {
    expect(
      dbConfigFromEnv({
        DATABASE_URL: 'file:a.db',
        TURSO_DATABASE_URL: 'libsql://t',
        DATABASE_AUTH_TOKEN: 'a',
        TURSO_AUTH_TOKEN: 'b',
      }),
    ).toEqual({ url: 'file:a.db', authToken: 'a' });
  });

  it('uses the Turso names alone', () => {
    expect(dbConfigFromEnv({ TURSO_DATABASE_URL: 'libsql://t', TURSO_AUTH_TOKEN: 'b' })).toEqual({
      url: 'libsql://t',
      authToken: 'b',
    });
  });

  it('omits authToken when none is set', () => {
    expect(dbConfigFromEnv({ DATABASE_URL: 'file:a.db' })).toEqual({ url: 'file:a.db' });
  });

  it('treats empty strings as missing', () => {
    expect(dbConfigFromEnv({ DATABASE_URL: '' })).toBeNull();
    expect(dbConfigFromEnv({ DATABASE_URL: '', TURSO_DATABASE_URL: 'libsql://t' })).toEqual({ url: 'libsql://t' });
  });
});
