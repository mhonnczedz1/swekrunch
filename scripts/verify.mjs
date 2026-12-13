// Runs every check in order and stops at the first failure.
// A step whose npm script doesn't exist yet is skipped with a message.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** @type {Array<[label: string, command: string]>} */
export const STEPS = [
  ['lockfile:check', 'npm run lockfile:check'],
  ['progress:check', 'npm run progress:check'],
  ['lint', 'npm run lint'],
  ['typecheck', 'npm run typecheck'],
  ['test', 'npm run test'],
  ['content:check', 'npm run content:check'],
  ['examples:test', 'npm run examples:test'],
  ['build', 'npm run build'],
  ['test:e2e', 'npm run test:e2e'],
  ['test:gallery', 'npm run test:gallery'],
];

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const { scripts = {} } = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  for (const [label, command] of STEPS) {
    if (!(label in scripts)) {
      console.log(`\n-- ${label}: skipped (no "${label}" npm script yet)`);
      continue;
    }
    console.log(`\n-- ${label}: ${command}`);
    const result = spawnSync(command, { cwd: root, stdio: 'inherit', shell: true });
    if (result.status !== 0) {
      console.error(`\nverify failed at ${label}.`);
      process.exit(result.status ?? 1);
    }
  }
  console.log('\nverify: all steps passed.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
