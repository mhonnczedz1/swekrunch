// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { checkLockfile, checkLockfileFile } from './check-lockfile.mjs';

const lock = (packages: Record<string, object>) => JSON.stringify({ lockfileVersion: 3, packages });
const good = 'https://registry.npmjs.org/left-pad/-/left-pad-1.3.0.tgz';

describe('checkLockfile', () => {
  test('npmjs URLs, the root entry, and workspace links are fine', () => {
    const text = lock({
      '': { name: 'app' },
      'node_modules/left-pad': { version: '1.3.0', resolved: good },
      'node_modules/local': { resolved: 'packages/local', link: true },
    });
    expect(checkLockfile(text)).toEqual([]);
  });

  test('reports each package and URL that is not on the public registry', () => {
    const bad = 'https://npm.apple.com/foo/-/foo-1.0.0.tgz';
    const lookalike = 'https://registry.npmjs.org.evil.example/bar/-/bar-1.0.0.tgz';
    const messages = checkLockfile(
      lock({
        'node_modules/left-pad': { resolved: good },
        'node_modules/foo': { resolved: bad },
        'node_modules/bar': { resolved: lookalike },
      }),
    );
    expect(messages).toHaveLength(2);
    expect(messages[0]).toContain('node_modules/foo');
    expect(messages[0]).toContain(bad);
    expect(messages[1]).toContain('node_modules/bar');
  });

  test.each([
    ['an empty object', '{}'],
    ['null', 'null'],
    ['a v1-style lockfile with only dependencies', JSON.stringify({ lockfileVersion: 1, dependencies: { 'left-pad': { resolved: good } } })],
    ['a lockfile with packages but lockfileVersion 1', JSON.stringify({ lockfileVersion: 1, packages: {} })],
  ])('%s is an error', (_name, text) => {
    const messages = checkLockfile(text);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('package-lock.json');
  });

  test('unparseable text is an error', () => {
    const messages = checkLockfile('not json');
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('package-lock.json');
  });
});

describe('checkLockfileFile', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'swk-lock-'));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  test('a missing lockfile is an error', () => {
    const messages = checkLockfileFile(join(dir, 'package-lock.json'));
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('package-lock.json');
  });

  test('reads a file from disk', () => {
    const path = join(dir, 'package-lock.json');
    writeFileSync(path, lock({ 'node_modules/left-pad': { resolved: good } }));
    expect(checkLockfileFile(path)).toEqual([]);
  });

  test('the real lockfile is clean', () => {
    expect(checkLockfileFile(resolve(import.meta.dirname, '..', 'package-lock.json'))).toEqual([]);
  });
});
