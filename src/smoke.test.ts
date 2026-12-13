import { test, expect } from 'vitest';
import { STEPS } from '../scripts/verify.mjs';

test('verify runs checks in the agreed order', () => {
  expect(STEPS.map(([label]) => label)).toEqual([
    'lockfile:check',
    'progress:check',
    'lint',
    'typecheck',
    'test',
    'content:check',
    'examples:test',
    'build',
    'test:e2e',
    'test:gallery',
  ]);
});
