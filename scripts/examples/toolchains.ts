// Version pins and the checks that the pytest environment (.venv) matches them.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Language } from './checks.ts';

export type Pins = { python: string; go: string; goModule: string };
export type Stamp = { python: string; requirements: string };

export const SETUP_HINT = 'Run: npm run examples:setup';

function readText(path: string, missing: string): string {
  if (!existsSync(path)) throw new Error(missing);
  return readFileSync(path, 'utf8');
}

function readBytes(path: string, missing: string): Buffer {
  if (!existsSync(path)) throw new Error(missing);
  return readFileSync(path);
}

/** The Python version from .python-version, and the Go version and module path from content/go.mod. */
export function readPins(root: string): Pins {
  const python = readText(join(root, '.python-version'), 'Missing .python-version.').trim();
  const goMod = readText(join(root, 'content/go.mod'), 'Missing content/go.mod.');
  const go = /^go\s+(\S+)(?:\s*\/\/.*)?\s*$/m.exec(goMod)?.[1];
  if (go === undefined) throw new Error('content/go.mod has no go line.');
  const goModule = /^module\s+(\S+)\s*$/m.exec(goMod)?.[1] ?? '';
  return { python, go, goModule };
}

/** What an up-to-date venv's stamp holds: the Python pin and the sha256 of requirements-dev.txt. */
export function expectedStamp(root: string): Stamp {
  const requirements = createHash('sha256').update(readBytes(join(root, 'requirements-dev.txt'), 'Missing requirements-dev.txt.')).digest('hex');
  return { python: readPins(root).python, requirements };
}

/** missing: no <venv>/bin/python. stale: no stamp, or it differs from the pins. */
export function venvState(root: string, venv: string): 'ready' | 'missing' | 'stale' {
  try {
    if (!statSync(join(venv, 'bin/python')).isFile()) return 'missing';
  } catch {
    return 'missing';
  }
  try {
    const stamp = JSON.parse(readFileSync(join(venv, 'swekrunch-stamp.json'), 'utf8')) as Partial<Stamp>;
    const expected = expectedStamp(root);
    return stamp.python === expected.python && stamp.requirements === expected.requirements ? 'ready' : 'stale';
  } catch {
    return 'stale';
  }
}

export function writeStamp(root: string, venv: string): void {
  writeFileSync(join(venv, 'swekrunch-stamp.json'), JSON.stringify(expectedStamp(root)) + '\n');
}

/**
 * What is missing or out of date, one message per language: python when `venv` is missing or was
 * set up for other pins, go when `go version` can't run under `env`. JavaScript only needs Node,
 * which is already running.
 */
export function toolchainProblems(root: string, venv: string, env: NodeJS.ProcessEnv): Partial<Record<Language, string>> {
  const problems: Partial<Record<Language, string>> = {};
  const state = venvState(root, venv);
  if (state === 'missing') problems.python = `pytest isn't set up (no .venv). ${SETUP_HINT}`;
  else if (state === 'stale') {
    problems.python = `.venv was set up for a different requirements-dev.txt or Python version. ${SETUP_HINT}`;
  }
  const go = spawnSync('go', ['version'], { env, encoding: 'utf8' });
  if (go.error !== undefined || go.status !== 0) {
    problems.go = "Go isn't installed or isn't on PATH. Install Go 1.27 or newer (see content/go.mod), then rerun.";
  }
  return problems;
}
