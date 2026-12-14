// Builds the gallery and runs its Playwright suite. Screenshot baselines are compared in CI only.
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/**
 * @param {{ ci: boolean, args: string[] }} options
 * @returns {{ playwrightArgs: string[], note: string | null }}
 */
export function planGalleryRun({ ci, args }) {
  if (ci) return { playwrightArgs: args, note: null };
  if (args.some((a) => a === '--update-snapshots' || a === '-u' || a.startsWith('--update-snapshots='))) {
    throw new Error(
      'Baselines come from CI. See "Screenshot baselines come from CI" in docs/foundation/design-system/design-system.md.',
    );
  }
  return {
    playwrightArgs: ['--grep-invert', '@screenshot', ...args],
    note: 'screenshots skipped: baselines are compared in CI only',
  };
}

function main() {
  let plan;
  try {
    plan = planGalleryRun({ ci: Boolean(process.env.CI), args: process.argv.slice(2) });
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
  if (plan.note) console.log(plan.note);
  const commands = [
    ['npm', ['run', 'build:gallery']],
    ['npx', ['playwright', 'test', '--config', 'playwright.gallery.config.ts', ...plan.playwrightArgs]],
  ];
  for (const [cmd, cmdArgs] of commands) {
    const result = spawnSync(cmd, cmdArgs, { stdio: 'inherit' });
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
