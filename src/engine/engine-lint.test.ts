// @vitest-environment node
// Proves the engine's ESLint rules: a DOM-free core and Node modules only in the reference loader.
import { ESLint } from 'eslint';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const eslint = new ESLint({ cwd: root });

async function restricted(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: resolve(root, filePath) });
  return (result?.messages ?? [])
    .filter((m) => ['no-restricted-globals', 'no-restricted-imports', 'no-restricted-syntax'].includes(m.ruleId ?? ''))
    .map((m) => m.ruleId ?? '');
}

const DOC = 'export const t = document.title;\n';
const WIN = 'export const w = window.innerWidth;\n';
const NODE = "import { readFileSync } from 'node:fs';\nexport { readFileSync };\n";

// The first lintText call loads the whole config, which is slow on a cold run.
describe('engine lint rules', { timeout: 60_000 }, () => {
  it('blocks DOM globals in the core, themes, backdrop, and index', async () => {
    expect(await restricted('src/engine/core/x.ts', DOC)).toEqual(['no-restricted-globals']);
    expect(await restricted('src/engine/themes/x.ts', WIN)).toEqual(['no-restricted-globals']);
    expect(await restricted('src/engine/backdrop/x.ts', DOC)).toEqual(['no-restricted-globals']);
    expect(await restricted('src/engine/index.ts', WIN)).toEqual(['no-restricted-globals']);
  });

  it.each([
    ['src/engine/core/x.test.ts', DOC],
    ['src/engine/dom/x.ts', DOC],
    ['src/engine/react/x.tsx', DOC],
  ])('allows DOM globals in %s', async (file, code) => {
    expect(await restricted(file, code)).toEqual([]);
  });

  it('allows node: imports only in the reference loader', async () => {
    expect(await restricted('src/engine/testing/reference.ts', NODE)).toEqual([]);
    expect(await restricted('src/engine/testing/fixtures.ts', NODE)).toHaveLength(1);
    expect(await restricted('src/engine/core/x.ts', NODE)).toHaveLength(1);
  });
});
