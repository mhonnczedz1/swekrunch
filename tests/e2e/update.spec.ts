import { spawn, type ChildProcess } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { portsFor } from '../../scripts/ports.mjs';

// Builds two versions side by side (each in its own dist folder, so .next is never touched), serves
// the first, then swaps in the second behind the same address. Chromium only: WebKit doesn't run service workers reliably.
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'one Chromium project is enough');
});

const NEXT = './node_modules/.bin/next';
const port = portsFor(process.cwd()).app + 2;
const origin = `http://127.0.0.1:${port}`;
const dir = (id: string) => `.next-update-${id}`;

function envFor(id: string): NodeJS.ProcessEnv {
  return { ...process.env, NODE_ENV: 'production', NEXT_PUBLIC_BUILD_ID: `build-${id}`, SWK_DIST_DIR: dir(id) };
}

function run(args: string[], env: NodeJS.ProcessEnv): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(NEXT, args, { env, stdio: 'ignore' });
    child.on('error', reject);
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`next ${args.join(' ')} exited with ${code}`))));
  });
}

async function serve(id: string): Promise<ChildProcess> {
  const child = spawn(NEXT, ['start', '-p', String(port), '-H', '127.0.0.1'], { env: envFor(id), stdio: 'ignore' });
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(origin)).ok) return child;
    } catch {
      // Not listening yet.
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  child.kill();
  throw new Error('the server did not start');
}

function stop(child: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    child.on('exit', () => resolve());
    child.kill();
  });
}

test('a new deploy shows the update bar, and Reload loads the new build', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  await run(['build'], envFor('a'));
  await run(['build'], envFor('b'));

  let server = await serve('a');
  try {
    await page.goto(origin);
    await expect(page.locator('meta[name="build-id"]')).toHaveAttribute('content', 'build-a');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30_000 });
    await expect(page.getByText('Update ready')).toHaveCount(0);

    await stop(server);
    server = await serve('b');

    await page.reload();
    await expect(page.getByText('Update ready')).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Reload' }).click();
    await expect(page.locator('meta[name="build-id"]')).toHaveAttribute('content', 'build-b', { timeout: 30_000 });
  } finally {
    await stop(server);
  }
});
