import type { Database } from '@sqlite.org/sqlite-wasm';
import { StoreError } from '../errors';

/** The package has no type by this name, so every store file uses this alias. */
export type Sqlite3Db = Database;

export interface Migration {
  version: number;
  name: string;
  up(db: Sqlite3Db): void;
}

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: 'events and meta',
    up(db) {
      db.exec(`
        CREATE TABLE events (id TEXT PRIMARY KEY, device TEXT NOT NULL, seq INTEGER NOT NULL, type TEXT NOT NULL,
          payload TEXT NOT NULL, at INTEGER NOT NULL, day TEXT NOT NULL, synced INTEGER NOT NULL DEFAULT 0,
          UNIQUE (device, seq));
        CREATE INDEX events_unsynced ON events (device, seq) WHERE synced = 0;
        CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      `);
    },
  },
];

function describeCause(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

/**
 * Runs each pending migration in its own transaction, setting `user_version` inside it. A failure
 * rolls that migration back and throws `migration`; a database from a newer app throws `newer-schema`.
 */
export function runMigrations(
  db: Sqlite3Db,
  migrations: readonly Migration[],
): { from: number; to: number } {
  migrations.forEach((migration, index) => {
    if (migration.version !== index + 1) {
      throw new StoreError(
        'migration',
        `migration ${index + 1} is missing (found version ${migration.version} at position ${index + 1})`,
      );
    }
  });
  const latest = migrations.length;
  const from = Number(db.selectValue('PRAGMA user_version'));
  if (from > latest) {
    throw new StoreError('newer-schema', `database is at version ${from}, this app knows up to ${latest}`);
  }
  for (const migration of migrations.slice(from)) {
    db.exec('BEGIN IMMEDIATE');
    try {
      migration.up(db);
      db.exec(`PRAGMA user_version = ${migration.version}`);
      db.exec('COMMIT');
    } catch (cause) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // The transaction may already be gone; the original error matters more.
      }
      throw new StoreError(
        'migration',
        `migration ${migration.version} (${migration.name}) failed: ${describeCause(cause)}`,
        { cause },
      );
    }
  }
  return { from, to: Math.max(from, latest) };
}
