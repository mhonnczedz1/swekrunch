// @vitest-environment node
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { beforeAll, describe, expect, test } from 'vitest';
import { StoreError } from '../errors';
import { MIGRATIONS, runMigrations } from './migrations';
import type { Migration, Sqlite3Db } from './migrations';

let sqlite3: Awaited<ReturnType<typeof sqlite3InitModule>>;
beforeAll(async () => {
  sqlite3 = await sqlite3InitModule();
}, 30_000);

function newDb(): Sqlite3Db {
  return new sqlite3.oo1.DB(':memory:');
}

function userVersion(db: Sqlite3Db): number {
  return Number(db.selectValue('PRAGMA user_version'));
}

function tableNames(db: Sqlite3Db): string[] {
  return db.selectValues("SELECT name FROM sqlite_master WHERE type = 'table'").map(String);
}

function eventCount(db: Sqlite3Db): number {
  return Number(db.selectValue('SELECT count(*) FROM events'));
}

function thrown(fn: () => void): StoreError {
  try {
    fn();
  } catch (error) {
    return error as StoreError;
  }
  throw new Error('expected a throw');
}

const v1 = MIGRATIONS[0]!;

function seedThree(db: Sqlite3Db): void {
  runMigrations(db, [v1]);
  for (let i = 1; i <= 3; i++) {
    db.exec({
      sql: "INSERT INTO events (id, device, seq, type, payload, at, day) VALUES (?, 'd', ?, 'lesson.done', '{}', 1, '2026-01-01')",
      bind: [`id-${i}`, i],
    });
  }
}

describe('runMigrations', () => {
  test('a new database goes to the highest version', () => {
    const db = newDb();
    expect(runMigrations(db, MIGRATIONS)).toEqual({ from: 0, to: 1 });
    expect(userVersion(db)).toBe(1);
    expect(tableNames(db)).toEqual(expect.arrayContaining(['events', 'meta']));
    expect(runMigrations(db, MIGRATIONS)).toEqual({ from: 1, to: 1 });
  });

  test('a migration that fails halfway rolls back and the next start retries', () => {
    const db = newDb();
    seedThree(db);
    const broken: Migration = {
      version: 2,
      name: 'extra',
      up: (d) => {
        d.exec('CREATE TABLE extra (x)');
        throw new Error('boom');
      },
    };
    const error = thrown(() => runMigrations(db, [v1, broken]));
    expect(error).toBeInstanceOf(StoreError);
    expect(error.code).toBe('migration');
    expect(error.message).toContain('migration 2');
    expect(error.message).toContain('boom');
    expect(userVersion(db)).toBe(1);
    expect(tableNames(db)).not.toContain('extra');
    expect(eventCount(db)).toBe(3);

    const working: Migration = { version: 2, name: 'extra', up: (d) => d.exec('CREATE TABLE extra (x)') };
    expect(runMigrations(db, [v1, working])).toEqual({ from: 1, to: 2 });
    expect(userVersion(db)).toBe(2);
    expect(eventCount(db)).toBe(3);
  });

  test('a newer schema throws and writes nothing', () => {
    const db = newDb();
    seedThree(db);
    db.exec('PRAGMA user_version = 9');
    const error = thrown(() => runMigrations(db, MIGRATIONS));
    expect(error.code).toBe('newer-schema');
    expect(userVersion(db)).toBe(9);
    expect(eventCount(db)).toBe(3);
  });

  test('a gap in the versions throws before anything runs', () => {
    const db = newDb();
    const three: Migration = { version: 3, name: 'three', up: (d) => d.exec('CREATE TABLE three (x)') };
    const error = thrown(() => runMigrations(db, [v1, three]));
    expect(error.code).toBe('migration');
    expect(error.message).toContain('2');
    expect(userVersion(db)).toBe(0);
    expect(tableNames(db)).not.toContain('events');
  });
});
