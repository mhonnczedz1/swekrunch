// The one place the database driver is named. Swapping hosts means another `Db` implementation here.
export type SqlValue = string | number | bigint | null | Uint8Array;
export interface SqlStatement {
  sql: string;
  args?: readonly SqlValue[];
}
export interface SqlResult {
  rows: Record<string, SqlValue>[];
  rowsAffected: number;
}
export interface Db {
  execute(stmt: SqlStatement): Promise<SqlResult>;
  /** One write transaction: all or nothing. */
  batch(stmts: readonly SqlStatement[]): Promise<SqlResult[]>;
  close(): void;
}

interface Loaders {
  node(): Promise<typeof import('@libsql/client')>;
  web(): Promise<typeof import('@libsql/client/web')>;
}

const defaultLoaders: Loaders = {
  node: () => import('@libsql/client'),
  web: () => import('@libsql/client/web'),
};

function toResult(r: { rows: unknown[]; rowsAffected: number }): SqlResult {
  const rows = r.rows.map((row) => {
    // libsql rows are array-like with named properties too; copy the named columns into a plain object.
    const out: Record<string, SqlValue> = {};
    const columns = (row as { length: number }).length;
    for (const key of Object.keys(row as object)) {
      if (/^\d+$/.test(key) && Number(key) < columns) continue;
      out[key] = (row as Record<string, SqlValue>)[key]!;
    }
    return out;
  });
  return { rows, rowsAffected: r.rowsAffected };
}

export async function openDb(
  config: { url: string; authToken?: string },
  load: Loaders = defaultLoaders,
): Promise<Db> {
  const { url, authToken } = config;
  const local = url === ':memory:' || url.startsWith('file:');
  const remote = url.startsWith('libsql:') || url.startsWith('https:');
  if (!local && !remote) {
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url)?.[1] ?? '(none)';
    throw new Error(`Unsupported database URL scheme "${scheme}". Use file:, :memory:, libsql:, or https:.`);
  }
  const { createClient } = local ? await load.node() : await load.web();
  const client = createClient({ url, authToken, intMode: 'number' });
  return {
    async execute(stmt) {
      return toResult(await client.execute({ sql: stmt.sql, args: stmt.args ? [...stmt.args] : [] }));
    },
    async batch(stmts) {
      const rs = await client.batch(
        stmts.map((s) => ({ sql: s.sql, args: s.args ? [...s.args] : [] })),
        'write',
      );
      return rs.map(toResult);
    },
    close() {
      client.close();
    },
  };
}
