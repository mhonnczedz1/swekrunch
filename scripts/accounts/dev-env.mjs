// Writes a gitignored .env.local for `next dev`. Never overwrites an existing one.
import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { portsFor } from '../ports.mjs';

/**
 * @param {string} dir the worktree folder
 * @param {Record<string, string | undefined>} [env]
 * @returns {{ created: boolean, message: string }}
 */
export function writeDevEnv(dir, env = process.env) {
  const file = join(dir, '.env.local');
  if (existsSync(file)) return { created: false, message: `.env.local exists, left unchanged: ${file}` };
  const { app } = portsFor(dir, env);
  const text = [
    '# Written by npm run accounts:dev-env. Local development only; never commit.',
    'DATABASE_URL=file:.data/accounts.db',
    `RECOVERY_CODE_KEY=${randomBytes(32).toString('base64')}`,
    `SWK_SITE_ORIGIN=http://127.0.0.1:${app}`,
    '',
  ].join('\n');
  writeFileSync(file, text, { flag: 'wx' });
  return { created: true, message: `Wrote ${file}` };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(writeDevEnv(process.cwd()).message);
}
