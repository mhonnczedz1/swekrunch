// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDb, type Db } from './adapter.ts';
import { ACCOUNT_DATA_TABLES, SERVER_MIGRATIONS, migrate, type ServerMigration } from './migrations.ts';

let dir: string;
let dbs: Db[] = [];

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swk-mig-'));
});
afterEach(() => {
  for (const d of dbs) d.close();
  dbs = [];
  fs.rmSync(dir, { recursive: true, force: true });
});

async function open(name = 'm.db'): Promise<Db> {
  const db = await openDb({ url: `file:${path.join(dir, name)}` });
  dbs.push(db);
  return db;
}

async function tables(db: Db): Promise<string[]> {
  const r = await db.execute({ sql: "select name from sqlite_master where type = 'table' and name not like 'sqlite_%' order by name" });
  return r.rows.map((row) => row.name as string);
}

async function versions(db: Db): Promise<number[]> {
  const r = await db.execute({ sql: 'select version from schema_migrations order by version' });
  return r.rows.map((row) => row.version as number);
}

describe('migrate', () => {
  it('brings a new database to version 1 and is then a no-op', async () => {
    const db = await open();
    expect(await migrate(db)).toEqual({ from: 0, to: 1 });
    expect(await tables(db)).toEqual(['rate_limits', 'schema_migrations', 'sessions', 'users']);
    expect(await versions(db)).toEqual([1]);
    expect(await migrate(db)).toEqual({ from: 1, to: 1 });
  });

  it('rolls back a failing migration entirely', async () => {
    const db = await open();
    await migrate(db);
    const bad: ServerMigration = {
      version: 2,
      name: 'bad',
      statements: ['create table first_one (id integer primary key) strict', 'insert into nope values (1)'],
    };
    await expect(migrate(db, [...SERVER_MIGRATIONS, bad])).rejects.toThrow(/migration 2 \(bad\) failed/);
    expect(await versions(db)).toEqual([1]);
    expect(await tables(db)).not.toContain('first_one');
  });

  it('lets two instances migrate the same file at once', async () => {
    const a = await open();
    const b = await open();
    const [ra, rb] = await Promise.all([migrate(a), migrate(b)]);
    expect(ra.to).toBe(1);
    expect(rb.to).toBe(1);
    expect(await versions(a)).toEqual([1]);
  });

  it('rejects a gap in versions before creating anything', async () => {
    const db = await open();
    const gap: ServerMigration[] = [
      { version: 1, name: 'one', statements: ['create table one (id integer) strict'] },
      { version: 3, name: 'three', statements: ['create table three (id integer) strict'] },
    ];
    await expect(migrate(db, gap)).rejects.toThrow(/2/);
    expect(await tables(db)).toEqual([]);
  });

  it('makes users.username unique', async () => {
    const db = await open();
    await migrate(db);
    const insert = (id: string) =>
      db.execute({
        sql: 'insert into users (id, username, password_hash, recovery_hash, recovery_enc, created_at) values (?, ?, ?, ?, ?, ?)',
        args: [id, 'ada', 'p', 'r', 'e', 1],
      });
    await insert('1');
    await expect(insert('2')).rejects.toThrow();
  });
});

describe('ACCOUNT_DATA_TABLES', () => {
  async function tablesWithUserId(db: Db): Promise<string[]> {
    const r = await db.execute({
      sql: "select m.name as name from sqlite_master m, pragma_table_info(m.name) p where m.type = 'table' and p.name = 'user_id' order by m.name",
    });
    return r.rows.map((row) => row.name as string);
  }

  it('lists every table that has a user_id column', async () => {
    const db = await open();
    await migrate(db);
    for (const t of await tablesWithUserId(db)) expect(ACCOUNT_DATA_TABLES).toContain(t);
  });

  it('fails the check when a migration adds an unlisted user_id table', async () => {
    const db = await open();
    await migrate(db, [
      ...SERVER_MIGRATIONS,
      { version: 2, name: 'test-only', statements: ['create table stray (user_id text not null) strict'] },
    ]);
    const missing = (await tablesWithUserId(db)).filter((t) => !ACCOUNT_DATA_TABLES.includes(t));
    expect(missing).toEqual(['stray']);
  });
});
