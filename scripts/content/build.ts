// The content build: loads content/, prints every issue, and (when there are no errors) writes the
// typed modules the app imports to src/content/generated/. Plain Node runs this file.
//
//   node scripts/content/build.ts [--strict] [--lock] [--root content] [--out src/content/generated]
//
// --strict  new IDs missing from released-ids.txt are errors, and the ledger is checked against main's.
// --lock    appends the current IDs to <root>/released-ids.txt.
//
// --out must be empty, missing, or hold a `.swk-generated` marker (this script writes it), and sit inside the repo.
// SWK_REPO_ROOT overrides the repo root (found from this file's location) and exists for the tests.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { emitContent } from '../../src/content/build/emit.ts';
import { collectIds, mergeLedger, parseLedger } from '../../src/content/build/ids.ts';
import { formatIssue } from '../../src/content/build/issues.ts';
import { loadContent } from '../../src/content/build/load.ts';

type Options = { strict: boolean; lock: boolean; root: string; out: string };

class UsageError extends Error {}
class GitError extends Error {}

function parseArgs(argv: string[]): Options {
  const options: Options = { strict: false, lock: false, root: 'content', out: 'src/content/generated' };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] as string;
    if (arg === '--strict') options.strict = true;
    else if (arg === '--lock') options.lock = true;
    else if (arg === '--root' || arg === '--out') {
      const value = argv[++i];
      if (value === undefined || value.startsWith('--')) throw new UsageError(`${arg} needs a folder.`);
      options[arg === '--root' ? 'root' : 'out'] = value;
    } else throw new UsageError(`Unknown option "${arg}".`);
  }
  return options;
}

/**
 * The text of `released-ids.txt` in the last commit of `ref`; '' when that commit has no ledger (nothing
 * shipped). `null` when `ref` doesn't exist. Any other git failure throws, so it can't pass for "nothing shipped".
 */
function ledgerAt(ref: string, cwd: string): string | null {
  const git = (...args: string[]): string =>
    execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    git('rev-parse', '--verify', '--quiet', `${ref}^{commit}`);
  } catch (error) {
    // `--verify --quiet` exits 1 with no output for an unknown revision; anything else is a real failure.
    if ((error as { status?: unknown }).status === 1) return null;
    const stderr = (error as { stderr?: unknown }).stderr;
    const detail = (typeof stderr === 'string' && stderr.trim() !== '' ? stderr : String(error)).trim().split('\n')[0];
    throw new GitError(`Couldn't check ${ref}: ${detail}`);
  }
  try {
    // `./` makes the path relative to `cwd`, so `--root` can be any folder inside the repo.
    if (git('ls-tree', '--name-only', ref, '--', './released-ids.txt').trim() === '') return '';
    return git('show', `${ref}:./released-ids.txt`);
  } catch (error) {
    const stderr = (error as { stderr?: unknown }).stderr;
    const detail = (typeof stderr === 'string' && stderr.trim() !== '' ? stderr : String(error)).trim().split('\n')[0];
    throw new GitError(`Couldn't read released-ids.txt from ${ref}: ${detail}`);
  }
}

/** The ledger on origin/main, else main. `null` when neither ref exists. Nothing has shipped when the file is absent there. */
function previousLedger(root: string): string | null {
  return ledgerAt('origin/main', root) ?? ledgerAt('main', root);
}

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

function main(argv: string[]): number {
  let options: Options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    console.error(`error: ${error.message}`);
    return 1;
  }
  const root = resolve(options.root);
  const out = resolve(options.out);
  if (!existsSync(root)) {
    console.error(`error: There is no content folder at ${root}. Pass --root, or run this from the project folder.`);
    return 1;
  }

  let ledger: string | null | undefined;
  if (options.strict) {
    try {
      ledger = previousLedger(root);
    } catch (error) {
      if (!(error instanceof GitError)) throw error;
      console.error(`error: ${error.message}`);
      return 1;
    }
    if (ledger === null) {
      console.error('error: --strict needs origin/main or main to check the ID ledger history. Run git fetch origin main.');
      return 1;
    }
  }

  // `--lock` is how new IDs get into the ledger, so it never turns "new IDs not listed yet" into an error.
  const { bundle, issues } = loadContent(root, { strict: options.strict && !options.lock, previousLedger: ledger });
  const errors = issues.filter((issue) => issue.severity === 'error');
  const warnings = issues.filter((issue) => issue.severity === 'warning');
  for (const issue of [...errors, ...warnings]) console.log(formatIssue(issue));
  if (errors.length > 0 || bundle === null) {
    console.log(`content: ${plural(errors.length, 'error')}, ${plural(warnings.length, 'warning')}. Nothing was written.`);
    return 1;
  }

  try {
    emitContent(bundle, out, root, process.env.SWK_REPO_ROOT === undefined ? undefined : resolve(process.env.SWK_REPO_ROOT));
  } catch (error) {
    console.error(`error: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
  console.log(
    `content: ${plural(1, 'path')}, ${plural(bundle.courses.length, 'course')}, ${plural(bundle.units.length, 'unit')}, ` +
      `${plural(bundle.lessons.length, 'lesson')}, ${plural(bundle.lessons.reduce((sum, lesson) => sum + lesson.questionPool.length, 0), 'question')}, ` +
      plural(bundle.mocks.length, 'mock'),
  );

  if (options.lock) {
    const ledgerFile = join(root, 'released-ids.txt');
    const released = existsSync(ledgerFile) ? parseLedger(readFileSync(ledgerFile, 'utf8')) : [];
    const merged = mergeLedger(released, collectIds(bundle));
    writeFileSync(ledgerFile, merged);
    const added = parseLedger(merged).length - released.length;
    console.log(`content:lock: added ${plural(added, 'ID')}`);
  }
  return 0;
}

process.exitCode = main(process.argv.slice(2));
