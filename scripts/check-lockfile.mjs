// Fails when any "resolved" URL in package-lock.json is not on the public npm registry.
// Plain Node, no dependencies. Run as `npm run lockfile:check`.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REGISTRY = 'https://registry.npmjs.org/';

/**
 * @param {string} text contents of package-lock.json
 * @returns {string[]} one message per bad package, [] when the lockfile is clean
 */
export function checkLockfile(text) {
  let lock;
  try {
    lock = JSON.parse(text);
  } catch {
    return ['package-lock.json: not valid JSON.'];
  }
  const packages = lock?.packages;
  if (typeof packages !== 'object' || packages === null || !(lock.lockfileVersion >= 2)) {
    return ['package-lock.json: no packages section or lockfileVersion below 2 (lockfileVersion 3 expected).'];
  }
  const messages = [];
  for (const [path, entry] of Object.entries(packages)) {
    if (entry?.link === true || typeof entry?.resolved !== 'string') continue;
    if (!entry.resolved.startsWith(REGISTRY)) {
      messages.push(`${path || '(root)'}: resolved "${entry.resolved}" is not on ${REGISTRY}`);
    }
  }
  return messages;
}

/** @param {string} path path to package-lock.json */
export function checkLockfileFile(path) {
  if (!existsSync(path)) return ['package-lock.json: file not found.'];
  return checkLockfile(readFileSync(path, 'utf8'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const messages = checkLockfileFile(resolve(root, 'package-lock.json'));
  for (const message of messages) console.error(message);
  if (messages.length > 0) process.exit(1);
  console.log(`lockfile:check: every resolved URL is on ${REGISTRY}`);
}
