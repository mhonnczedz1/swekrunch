export interface DbConfig {
  url: string;
  authToken?: string;
}

const first = (env: Record<string, string | undefined>, ...names: string[]): string | undefined =>
  names.map((n) => env[n]).find((v) => v !== undefined && v !== '');

/** The database settings from the environment, or null when no URL is set. Empty strings count as missing. */
export function dbConfigFromEnv(env: Record<string, string | undefined>): DbConfig | null {
  const url = first(env, 'DATABASE_URL', 'TURSO_DATABASE_URL');
  if (!url) return null;
  const authToken = first(env, 'DATABASE_AUTH_TOKEN', 'TURSO_AUTH_TOKEN');
  return authToken ? { url, authToken } : { url };
}
