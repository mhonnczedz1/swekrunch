// Builds .venv/ with pytest from the hashed pins in requirements-dev.txt (pypi.org only).
//
//   node scripts/examples/setup.ts [--root <repo root>]
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expectedStamp, readPins, venvState, writeStamp } from './toolchains.ts';

function fail(message: string): number {
  console.error(`examples:setup: ${message}`);
  return 1;
}

function run(command: string, args: string[], cwd: string): number {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit' });
  return result.status ?? 1;
}

function main(argv: string[]): number {
  const rootFlag = argv.indexOf('--root');
  if (rootFlag >= 0 && argv[rootFlag + 1] === undefined) return fail('--root needs a path.');
  const root = resolve(rootFlag >= 0 ? (argv[rootFlag + 1] as string) : join(import.meta.dirname, '../..'));
  const venv = join(root, '.venv');

  // Read every pin file before touching .venv, so a missing file can't leave it wiped.
  let pins;
  try {
    pins = readPins(root);
    expectedStamp(root);
  } catch (error) {
    return fail((error as Error).message);
  }

  if (venvState(root, venv) === 'ready') {
    console.log('examples:setup: .venv is up to date.');
    return 0;
  }

  const probe = spawnSync('python3', ['-c', "import sys; print('%d.%d' % sys.version_info[:2])"], { cwd: root, encoding: 'utf8' });
  if (probe.error !== undefined || probe.status !== 0) {
    return fail(`Python ${pins.python} isn't installed or python3 isn't on PATH (see .python-version).`);
  }
  const found = probe.stdout.trim();
  if (found !== pins.python) return fail(`python3 is ${found}, but .python-version pins ${pins.python}.`);

  if (run('python3', ['-m', 'venv', '--clear', '.venv'], root) !== 0) return fail('Could not create .venv.');
  const pip = [
    '-m', 'pip', 'install', '--isolated', '--disable-pip-version-check', '--no-input',
    '--index-url', 'https://pypi.org/simple/', '--require-hashes', '--only-binary', ':all:',
    '-r', 'requirements-dev.txt',
  ];
  if (run(join(venv, 'bin/python'), pip, root) !== 0) return fail('pip install failed.');

  writeStamp(root, venv);
  const pytest = /^pytest==(\S+)/m.exec(readFileSync(join(root, 'requirements-dev.txt'), 'utf8'))?.[1] ?? '?';
  console.log(`examples:setup: pytest ${pytest} ready in .venv/`);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
