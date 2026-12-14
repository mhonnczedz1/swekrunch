// @vitest-environment node
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { expectedStamp, readPins, venvState, writeStamp } from './toolchains.ts';

const repoRoot = resolve(import.meta.dirname, '../..');
const temps: string[] = [];

function makeRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'swk-toolchains-'));
  temps.push(root);
  writeFileSync(join(root, '.python-version'), '3.15\n');
  mkdirSync(join(root, 'content'));
  writeFileSync(join(root, 'content/go.mod'), 'module m\n\ngo 1.27\n');
  writeFileSync(join(root, 'requirements-dev.txt'), '# pins\npytest==9.2.0 --hash=sha256:00\n');
  return root;
}

afterEach(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('readPins', () => {
  test('reads the Python and Go versions and the module path', () => {
    expect(readPins(makeRoot())).toEqual({ python: '3.15', go: '1.27', goModule: 'm' });
  });

  test('a missing .python-version throws', () => {
    const root = makeRoot();
    rmSync(join(root, '.python-version'));
    expect(() => readPins(root)).toThrow('Missing .python-version.');
  });

  test('a missing content/go.mod throws', () => {
    const root = makeRoot();
    rmSync(join(root, 'content/go.mod'));
    expect(() => readPins(root)).toThrow('Missing content/go.mod.');
  });

  test('a go.mod with no go line throws', () => {
    const root = makeRoot();
    writeFileSync(join(root, 'content/go.mod'), 'module m\n');
    expect(() => readPins(root)).toThrow('content/go.mod has no go line.');
  });
});

describe('readPins edge cases', () => {
  test('a go line with a trailing comment or a patch version still parses', () => {
    const root = makeRoot();
    writeFileSync(join(root, 'content/go.mod'), 'module m\r\n\r\ngo 1.27.4 // pinned\r\n');
    expect(readPins(root)).toMatchObject({ go: '1.27.4', goModule: 'm' });
  });

  test('expectedStamp says which pin file is missing', () => {
    const root = makeRoot();
    rmSync(join(root, 'requirements-dev.txt'));
    expect(() => expectedStamp(root)).toThrow('Missing requirements-dev.txt.');
  });
});

describe('venvState', () => {
  function makeVenv(root: string): string {
    const venv = join(root, '.venv');
    mkdirSync(join(venv, 'bin'), { recursive: true });
    writeFileSync(join(venv, 'bin/python'), '');
    return venv;
  }

  test('no venv folder is missing', () => {
    const root = makeRoot();
    expect(venvState(root, join(root, '.venv'))).toBe('missing');
  });

  test('a venv with no stamp is stale', () => {
    const root = makeRoot();
    expect(venvState(root, makeVenv(root))).toBe('stale');
  });

  test('a venv with a current stamp is ready', () => {
    const root = makeRoot();
    const venv = makeVenv(root);
    writeStamp(root, venv);
    expect(venvState(root, venv)).toBe('ready');
    expect(JSON.parse(readFileSync(join(venv, 'swekrunch-stamp.json'), 'utf8'))).toEqual(expectedStamp(root));
  });

  test('a changed requirements-dev.txt makes it stale', () => {
    const root = makeRoot();
    const venv = makeVenv(root);
    writeStamp(root, venv);
    appendFileSync(join(root, 'requirements-dev.txt'), '# changed\n');
    expect(venvState(root, venv)).toBe('stale');
  });

  test('a malformed stamp is stale', () => {
    const root = makeRoot();
    const venv = makeVenv(root);
    writeFileSync(join(venv, 'swekrunch-stamp.json'), '{not json');
    expect(venvState(root, venv)).toBe('stale');
    writeFileSync(join(venv, 'swekrunch-stamp.json'), 'null');
    expect(venvState(root, venv)).toBe('stale');
  });

  test('a folder where bin/python should be is missing', () => {
    const root = makeRoot();
    const venv = join(root, '.venv');
    mkdirSync(join(venv, 'bin/python'), { recursive: true });
    expect(venvState(root, venv)).toBe('missing');
  });

  test('a changed .python-version makes it stale', () => {
    const root = makeRoot();
    const venv = makeVenv(root);
    writeStamp(root, venv);
    writeFileSync(join(root, '.python-version'), '3.14\n');
    expect(venvState(root, venv)).toBe('stale');
  });
});

describe("the repo's own pin files", () => {
  test('readPins reads the real pins', () => {
    expect(readPins(repoRoot)).toEqual({ python: '3.15', go: '1.27', goModule: 'swekrunch.build-with-mhonn.dev/content' });
  });

  test('requirements-dev.txt pins pytest and its four dependencies with hashes', () => {
    const lines = readFileSync(join(repoRoot, 'requirements-dev.txt'), 'utf8')
      .split('\n')
      .filter((line) => line.trim() !== '' && !line.startsWith('#'));
    for (const line of lines) expect(line).toMatch(/^[a-z0-9-]+==\d+(\.\d+)+ --hash=sha256:[0-9a-f]{64}$/);
    const names = lines.map((line) => line.split('==')[0]).sort();
    expect(names).toEqual(['iniconfig', 'packaging', 'pluggy', 'pygments', 'pytest']);
    expect(lines.find((line) => line.startsWith('pytest=='))).toMatch(/^pytest==9\.2\.0 /);
  });
});
