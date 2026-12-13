// @vitest-environment node
// Proves the ESLint rule that keeps Node-only build code out of the app.
import { ESLint } from 'eslint';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const eslint = new ESLint({ cwd: root });

async function restricted(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: resolve(root, filePath) });
  return (result?.messages ?? []).filter((m) => m.ruleId === 'no-restricted-imports').map((m) => m.message);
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
});
