import type { Db } from './adapter.ts';

export interface ServerMigration {
  version: number;
  name: string;
  statements: readonly string[];
}

/** Migration 1 is the accounts schema. Sync appends migration 2 (the `events` table). */
export const SERVER_MIGRATIONS: readonly ServerMigration[] = [
  {
    version: 1,
    name: 'accounts',
    statements: [
      `CREATE TABLE users (
  id            TEXT PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  recovery_hash TEXT NOT NULL,
  recovery_enc  TEXT NOT NULL,
  created_at    INTEGER NOT NULL,
  last_sync_at  INTEGER
) STRICT`,
      `CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  renewed_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
) STRICT`,
      'CREATE INDEX sessions_user ON sessions (user_id)',
      'CREATE INDEX sessions_expires ON sessions (expires_at)',
      `CREATE TABLE rate_limits (
  key          TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  count        INTEGER NOT NULL,
  PRIMARY KEY (key, window_start)
) STRICT`,
      'CREATE INDEX rate_limits_window ON rate_limits (window_start)',
    ],
  },
];

/** Tables with a `user_id` column; account deletion clears each. Sync adds 'events'. */
export const ACCOUNT_DATA_TABLES: readonly string[] = ['sessions'];

async function currentVersion(db: Db): Promise<number> {
  const r = await db.execute({ sql: 'SELECT COALESCE(MAX(version), 0) AS v FROM schema_migrations' });
  return Number(r.rows[0]?.v ?? 0);
}

function causeOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export async function migrate(
  db: Db,
  migrations: readonly ServerMigration[] = SERVER_MIGRATIONS,
): Promise<{ from: number; to: number }> {
  migrations.forEach((m, i) => {
    if (m.version !== i + 1) {
      throw new Error(`migrations must run 1 to n with no gaps: expected version ${i + 1}, found ${m.version}`);
    }
  });

  await db.execute({
    sql: 'CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at INTEGER NOT NULL) STRICT',
  });

  const from = await currentVersion(db);
  let to = from;
  for (const m of migrations) {
    if (m.version <= from) continue;
    try {
      await db.batch([
        ...m.statements.map((sql) => ({ sql })),
        {
          sql: 'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
          args: [m.version, m.name, Date.now()],
        },
      ]);
    } catch (e) {
      // Another instance may have won the race; if so this version is applied and we carry on.
      if ((await currentVersion(db)) < m.version) {
        throw new Error(`migration ${m.version} (${m.name}) failed: ${causeOf(e)}`);
      }
    }
    to = m.version;
  }
  return { from, to };
}
