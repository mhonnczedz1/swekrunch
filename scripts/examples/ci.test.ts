// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';

interface Step {
  name?: string;
  uses?: string;
  run?: string;
  with?: Record<string, unknown>;
}

const root = resolve(import.meta.dirname, '../..');
const workflow = parse(readFileSync(resolve(root, '.github/workflows/ci.yml'), 'utf8')) as {
  jobs: { verify: { steps: Step[] } };
};
const steps = workflow.jobs.verify.steps;

function actionStep(name: string): Step {
  const step = steps.find((s) => s.uses?.startsWith(`${name}@`));
  if (!step) throw new Error(`ci.yml has no ${name} step`);
  return step;
}

function runIndex(command: string): number {
  return steps.findIndex((s) => s.run === command);
}

describe('ci.yml', () => {
  test('setup-python reads the version from .python-version', () => {
    const { with: options } = actionStep('actions/setup-python');
    expect(options?.['python-version-file']).toBe('.python-version');
    expect(options).not.toHaveProperty('python-version');
  });

  test('setup-go reads the version from content/go.mod', () => {
    const { with: options } = actionStep('actions/setup-go');
    expect(options?.['go-version-file']).toBe('content/go.mod');
    expect(options).not.toHaveProperty('go-version');
    expect(options?.cache).toBe(false);
  });

  test('examples:setup runs after npm ci and before verify', () => {
    const install = runIndex('npm ci');
    const setup = runIndex('npm run examples:setup');
    const verify = runIndex('npm run verify');
    expect(install).toBeGreaterThanOrEqual(0);
    expect(setup).toBeGreaterThan(install);
    expect(verify).toBeGreaterThan(setup);
  });
});
