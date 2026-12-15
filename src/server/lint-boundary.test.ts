// @vitest-environment node
// Proves the ESLint rules that keep server code out of the client and client code out of the server.
import { ESLint } from 'eslint';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const eslint = new ESLint({ cwd: root });

async function restricted(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: resolve(root, filePath) });
  return (result?.messages ?? [])
    .filter((m) => m.ruleId === 'no-restricted-imports' || m.ruleId === 'no-restricted-syntax')
    .map((m) => m.message);
}

const imp = (s: string) => `import * as x from '${s}';\nexport { x };\n`;

describe('server import boundary', () => {
  it.each([
    ['@/server/accounts/handlers', 'app/(learn)/account/page.tsx'],
    ['@/server/accounts/handlers', 'src/features/account/api.ts'],
    ['@/server/accounts/handlers', 'src/store/index.ts'],
    ['@/server', 'src/store/index.ts'],
    ['../server/accounts/handlers', 'src/features/account/api.ts'],
    ['../../src/server/accounts/handlers', 'app/(learn)/account/page.tsx'],
  ])('blocks %s from %s', async (spec, file) => {
    const messages = await restricted(file, imp(spec));
    expect(messages.some((m) => m.includes('Server code is for app/api and src/server only.'))).toBe(true);
  });

  it.each([
    ['node:crypto', 'src/server/accounts/hash.ts'],
    ['node:crypto', 'app/api/account/signup/route.ts'],
    ['@/server/accounts/handlers', 'app/api/account/signup/route.ts'],
    ['@/server/accounts/handlers', 'src/server/accounts/other.ts'],
    ['./hash.ts', 'src/server/accounts/handlers.ts'],
  ])('allows %s from %s', async (spec, file) => {
    expect(await restricted(file, imp(spec))).toEqual([]);
  });

  it('still blocks node:* in client code', async () => {
    expect(await restricted('src/features/account/api.ts', imp('node:crypto'))).toHaveLength(1);
  });

  it('still blocks a dynamic node: import in client code but allows it in server code', async () => {
    const code = "export const x = () => import('node:crypto');\n";
    expect(await restricted('src/features/account/api.ts', code)).toHaveLength(1);
    expect(await restricted('src/server/accounts/hash.ts', code)).toEqual([]);
  });

  it('keeps the content-build ban inside server code', async () => {
    expect(await restricted('src/server/accounts/x.ts', imp('@/content/build/load.ts'))).toHaveLength(1);
  });

  it.each(['@/store', '@/store/index', '@/ui/button', '@/features/account/api'])(
    'blocks %s from server code',
    async (spec) => {
      expect((await restricted('src/server/accounts/handlers.ts', imp(spec))).length).toBeGreaterThan(0);
    },
  );

  it('leaves test files exempt', async () => {
    expect(await restricted('src/features/account/x.test.ts', imp('@/server/accounts/handlers'))).toEqual([]);
    expect(await restricted('src/server/accounts/x.test.ts', imp('@/store'))).toEqual([]);
  });

  it.each([
    ["export const x = () => import('@/server/accounts/handlers');\n", 'src/features/account/api.ts'],
    ["export const x = () => import('../../server/accounts/handlers');\n", 'src/features/account/api.ts'],
    ["export const x = () => import(`@/server/accounts/handlers`);\n", 'src/features/account/api.ts'],
    ["export const x = () => import('../../src/server/accounts/handlers');\n", 'app/(learn)/account/page.tsx'],
    ["const x = require('@/server/accounts/handlers');\nexports.x = x;\n", 'src/features/account/x.cjs'],
    ["const x = require('../../server/accounts/handlers');\nexports.x = x;\n", 'src/features/account/x.cjs'],
  ])('blocks a dynamic server import: %s in %s', async (code, file) => {
    expect(await restricted(file, code)).toHaveLength(1);
  });

  it('allows dynamic server imports in app/api and src/server, and next/server anywhere', async () => {
    const dyn = "export const x = () => import('@/server/accounts/handlers');\n";
    expect(await restricted('app/api/account/signup/route.ts', dyn)).toEqual([]);
    expect(await restricted('src/server/accounts/other.ts', dyn)).toEqual([]);
    expect(await restricted('src/features/account/api.ts', imp('next/server'))).toEqual([]);
    expect(await restricted('src/features/account/api.ts', "export const x = () => import('next/server');\n")).toEqual([]);
  });

  it.each([
    '../../store/index',
    '../../store',
    '../../ui/button',
    '../../features/account/api',
    '../store/index.ts',
  ])('blocks the relative client import %s from server code', async (spec) => {
    expect((await restricted('src/server/accounts/h.ts', imp(spec))).length).toBeGreaterThan(0);
  });

  it.each([
    "export const x = () => import('@/store');\n",
    "export const x = () => import('../../store/index');\n",
    "export const x = () => import('../../ui/button');\n",
    "const x = require('../../features/account/api');\nexports.x = x;\n",
  ])('blocks a dynamic client import in server code: %s', async (code) => {
    const file = code.includes('require(') ? 'src/server/accounts/h.cjs' : 'src/server/accounts/h.ts';
    expect(await restricted(file, code)).toHaveLength(1);
  });

  it('allows server code to import its own neighbours and unrelated relative paths', async () => {
    expect(await restricted('src/server/accounts/h.ts', imp('../db/adapter.ts'))).toEqual([]);
    expect(await restricted('src/server/accounts/h.ts', imp('../../lib/x.ts'))).toEqual([]);
  });
}, 30_000);
