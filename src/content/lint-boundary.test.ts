// @vitest-environment node
// Proves the ESLint rule that keeps Node-only build code out of the app.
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

describe('content build import boundary', () => {
  it.each([
    ['./build/emit.ts', 'src/content/x.ts'],
    ['../build/emit.ts', 'src/content/api/x.ts'],
    ['./content/build/emit.ts', 'src/x.ts'],
    ['../content/build/load.ts', 'src/lib/x.ts'],
    ['@/content/build/load.ts', 'src/lib/x.ts'],
    ['../src/content/build/load.ts', 'app/page.tsx'],
    ['node:fs', 'src/content/x.ts'],
    ['node:fs', 'app/page.tsx'],
    ['./build', 'src/content/x.ts'],
    ['../build', 'src/content/api/x.ts'],
    ['../content/build', 'src/lib/x.ts'],
    ['@/content/build', 'src/lib/x.ts'],
  ])('blocks importing %s from %s', async (specifier, file) => {
    const messages = await restricted(file, `import * as x from '${specifier}';\nexport { x };\n`);
    expect(messages).toHaveLength(1);
  });

  it.each([
    ['./emit.ts', 'src/content/build/fixture.ts'],
    ['node:fs', 'src/content/build/load.ts'],
    ['./build/emit.ts', 'src/content/x.test.ts'],
    ['./build/emit.ts', 'src/content/x.test.tsx'],
    ['./build/emit.ts', 'src/content/x.check.tsx'],
    ['./api.ts', 'src/content/x.ts'],
  ])('allows importing %s from %s', async (specifier, file) => {
    expect(await restricted(file, `import * as x from '${specifier}';\nexport { x };\n`)).toEqual([]);
  });

  it('allows a type-only import from the build anywhere in the app, such as figure-check.ts', async () => {
    const code = "import type { ContentIssue } from './build/issues.ts';\nexport type X = ContentIssue;\n";
    expect(await restricted('src/content/figure-check.ts', code)).toEqual([]);
    expect(await restricted('src/content/other.ts', code)).toEqual([]);
  });

  it('blocks a value import from the build in figure-check.ts', async () => {
    const code = "import { formatIssue } from './build/emit.ts';\nexport { formatIssue };\n";
    expect(await restricted('src/content/figure-check.ts', code)).toHaveLength(1);
  });

  it('blocks inline type specifiers from the build, which verbatimModuleSyntax does not erase', async () => {
    for (const code of [
      "import { type A } from './build/issues.ts';\nexport type X = A;\n",
      "import { type A, b } from './build/issues.ts';\nexport { b };\nexport type X = A;\n",
      "export { type A } from './build/issues.ts';\n",
    ]) {
      const messages = await restricted('src/content/x.ts', code);
      expect(messages.some((m) => m.includes('inline `type` specifier')), code).toBe(true);
    }
  });

  it('keeps a top-level import type and export type from the build allowed', async () => {
    expect(await restricted('src/content/x.ts', "import type { A } from './build/issues.ts';\nexport type X = A;\n")).toEqual([]);
    expect(await restricted('src/content/x.ts', "export type { A } from './build/issues.ts';\n")).toEqual([]);
  });

  it('allows inline type specifiers inside the build itself and in tests', async () => {
    const code = "import { type A } from './issues.ts';\nexport type X = A;\n";
    expect(await restricted('src/content/build/load.ts', code)).toEqual([]);
    expect(await restricted('src/content/x.test.ts', code.replace('./issues', './build/issues'))).toEqual([]);
  });

  it.each([
    ["const x = await import('./build/emit.ts');\nexport { x };\n", 'src/content/x.ts'],
    ["const x = await import('../content/build/load.ts');\nexport { x };\n", 'src/lib/x.ts'],
    ["const x = await import('@/content/build');\nexport { x };\n", 'app/page.tsx'],
    ["const x = await import('node:fs');\nexport { x };\n", 'src/content/x.ts'],
    ["const x = await import(`./build/emit.ts`);\nexport { x };\n", 'src/content/x.ts'],
    ["const x = () => import('node:path');\nexport { x };\n", 'app/page.tsx'],
  ])('blocks a dynamic import: %s in %s', async (code, file) => {
    expect(await restricted(file, code)).toHaveLength(1);
  });

  it.each([
    ["const x = require('./build/emit.ts');\nexports.x = x;\n", 'src/content/x.cjs'],
    ["const x = require('node:fs');\nexports.x = x;\n", 'src/content/x.cjs'],
    ["const x = require('../content/build');\nexports.x = x;\n", 'src/lib/x.cjs'],
  ])('blocks a require call: %s in %s', async (code, file) => {
    expect(await restricted(file, code)).toHaveLength(1);
  });

  it('allows dynamic imports and requires that are not the build or node:, and in the exempt places', async () => {
    expect(await restricted('src/content/x.ts', "export const x = () => import('./api.ts');\n")).toEqual([]);
    expect(await restricted('src/content/x.ts', 'export const x = (name: string) => import(name);\n')).toEqual([]);
    expect(await restricted('src/content/x.cjs', "exports.x = require('./api.cjs');\n")).toEqual([]);
    expect(await restricted('src/content/build/x.ts', "export const x = () => import('node:fs');\n")).toEqual([]);
    expect(await restricted('src/content/x.test.ts', "export const x = () => import('./build/emit.ts');\n")).toEqual([]);
    expect(await restricted('src/content/x.check.tsx', "export const x = () => import('./build/emit.ts');\n")).toEqual([]);
  });

  it.each([
    'src/content/x.js',
    'src/content/x.jsx',
    'src/content/x.mjs',
    'src/content/x.mts',
    'app/x.js',
    'app/x.mjs',
  ])('covers %s, not just .ts and .tsx', async (file) => {
    expect(await restricted(file, "import * as x from './build/emit.ts';\nexport { x };\n")).toHaveLength(1);
    expect(await restricted(file, "import * as x from 'node:fs';\nexport { x };\n")).toHaveLength(1);
  });

  it('covers .cts and .cjs files', async () => {
    expect(await restricted('src/content/x.cjs', "const x = require('node:fs');\nexports.x = x;\n")).toHaveLength(1);
    expect(await restricted('src/content/x.cts', "const x = require('node:fs');\nexport = x;\n")).toHaveLength(1);
  });

  it('keeps the exemptions for the widened extensions', async () => {
    expect(await restricted('src/content/build/x.mjs', "import * as x from 'node:fs';\nexport { x };\n")).toEqual([]);
    expect(await restricted('src/content/build/x.js', "import * as x from 'node:fs';\nexport { x };\n")).toEqual([]);
  });
}, 30_000); // each test spawns ESLint, so don't depend on machine load
