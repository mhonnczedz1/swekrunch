// Fixed ports per worktree, so several sessions can run Playwright at the same time.
// Each worktree folder owns a block of 10 ports: the app is the first, the design gallery the next.
import { basename } from 'node:path';

/** Worktree folder name -> first port of its block of 10. Review worktrees are handled in portsFor. */
export const PORT_BLOCKS = {
  swekrunch: 4100,
  'swekrunch-foundation': 4110,
  'swekrunch-content': 4120,
  'swekrunch-lessons': 4130,
  'swekrunch-path-home': 4140,
  'swekrunch-accounts-and-sync': 4150,
  'swekrunch-mock-interviews': 4160,
};

const REVIEW_BASE = 4170;

/**
 * @param {string} dir a worktree path; its last folder name picks the block
 * @param {Record<string, string | undefined>} [env]
 * @returns {{ app: number, gallery: number }}
 */
export function portsFor(dir, env = process.env) {
  if (env.SWK_PORT) {
    const app = Number(env.SWK_PORT);
    if (!Number.isInteger(app) || app <= 0) throw new Error(`SWK_PORT must be a port number, got "${env.SWK_PORT}".`);
    return { app, gallery: app + 1 };
  }
  if (env.CI) return { app: 4173, gallery: 4174 };
  const name = basename(dir);
  let start = Object.hasOwn(PORT_BLOCKS, name) ? PORT_BLOCKS[name] : undefined;
  const review = /^swekrunch-review-(\d+)$/.exec(name);
  if (start === undefined && review && Number(review[1]) >= 1) start = REVIEW_BASE + 10 * (Number(review[1]) - 1);
  if (start === undefined) {
    throw new Error(
      `No port block for the folder "${name}". Add it to PORT_BLOCKS in scripts/ports.mjs, or set SWK_PORT.`,
    );
  }
  return { app: start, gallery: start + 1 };
}
