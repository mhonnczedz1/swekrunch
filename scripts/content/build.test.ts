// @vitest-environment node
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { collectIds } from '../../src/content/build/ids.ts';
import { loadContent } from '../../src/content/build/load.ts';
import { makeContentTree, removeFixtureTrees } from '../../src/content/build/fixture-tree.ts';

const SCRIPT = resolve(import.meta.dirname, 'build.ts');
const temps: string[] = [];
afterAll(() => {
  removeFixtureTrees();
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'swk-cli-'));
  temps.push(dir);
  return dir;
}

/** Runs the CLI in `cwd` (a temp folder, so `--strict` never sees this repo's git history). */
function run(args: string[], cwd: string = tempDir(), repoRoot: string = tmpdir()) {
  // The temp folders stand in for the repo, so --out may point into them. Destructive cases pass a real temp repo.
  const result = spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, SWK_REPO_ROOT: repoRoot },
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, all: result.stdout + result.stderr };
}

const git = (cwd: string, ...args: string[]): void => {
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], {
    cwd,
    stdio: 'ignore',
  });
};

describe('content build CLI', () => {
  it('exits 1 on an error, prints it with its file, line, and column, and writes nothing', () => {
    const root = makeContentTree((files) => {
      delete (files['courses/c1/u1/l1/lesson.yaml'] as { steps: { body?: string }[] }).steps[0]?.body;
    });
    const out = join(tempDir(), 'generated');
    const result = run(['--root', root, '--out', out]);
    expect(result.status).toBe(1);
    expect(result.all).toMatch(/content\/courses\/c1\/u1\/l1\/lesson\.yaml:\d+:\d+ error: Missing `body`\./);
    expect(existsSync(out)).toBe(false);
  });

  it('leaves an existing out folder untouched when there are errors', () => {
    const root = makeContentTree((files) => {
      delete (files['courses/c1/u1/l1/lesson.yaml'] as { steps: { body?: string }[] }).steps[0]?.body;
    });
    const out = join(tempDir(), 'generated');
    mkdirSync(out);
    writeFileSync(join(out, 'keep.txt'), 'still here');
    expect(run(['--root', root, '--out', out]).status).toBe(1);
    expect(readFileSync(join(out, 'keep.txt'), 'utf8')).toBe('still here');
  });

  it('exits 0 on a valid tree, prints errors-then-warnings-then the summary, and writes the modules', () => {
    const root = makeContentTree();
    const out = join(tempDir(), 'generated');
    const result = run(['--root', root, '--out', out]);
    expect(result.status).toBe(0);
    const lines = result.stdout.trim().split('\n');
    expect(lines.at(-1)).toBe('content: 1 path, 1 course, 1 unit, 1 lesson, 15 questions, 0 mocks');
    expect(lines.slice(0, -1).every((line) => / warning: /.test(line))).toBe(true);
    expect(readdirSync(out).sort()).toEqual(['.swk-generated', 'catalog.ts', 'faq.ts', 'figure-refs.ts', 'lessons', 'loaders.ts', 'pools', 'rules.ts']);
  });

  it('says what is wrong when the content folder is missing or empty, without crashing', () => {
    const missing = run(['--root', join(tempDir(), 'content'), '--out', join(tempDir(), 'generated')]);
    expect(missing.status).toBe(1);
    expect(missing.stderr).toMatch(/^error: There is no content folder at /);
    expect(missing.all).not.toMatch(/at .*\.ts:\d+/);

    const empty = join(tempDir(), 'content');
    mkdirSync(empty);
    const result = run(['--root', empty, '--out', join(tempDir(), 'generated')]);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('content/path.yaml:1:1 error: Missing path.yaml.');
  });

  it('refuses an --out that would wipe the content, with a plain error and nothing deleted', () => {
    const root = makeContentTree();
    for (const out of [root, dirname(root)]) {
      const result = run(['--root', root, '--out', out]);
      expect(result.status).toBe(1);
      expect(result.stderr).toMatch(/^error: Refusing to empty /);
      expect(result.all).not.toMatch(/at .*\.ts:\d+/);
      expect(existsSync(join(root, 'path.yaml'))).toBe(true);
      expect(existsSync(join(root, 'courses/c1/u1/l1/lesson.yaml'))).toBe(true);
    }
  });

  it('refuses an --out outside the repo, inside .git, or full of other files, with a plain error and nothing deleted', () => {
    const root = makeContentTree();
    const repo = tempDir();
    git(repo, 'init', '-q');
    const outside = tempDir();
    writeFileSync(join(outside, 'keep.txt'), 'mine');
    mkdirSync(join(repo, 'docs'));
    writeFileSync(join(repo, 'docs', 'keep.txt'), 'mine');
    const cases: [string, string][] = [
      [outside, 'outside the project'],
      [join(repo, '.git'), '.git'],
      [join(repo, 'docs'), 'not generated'],
    ];
    for (const [out, why] of cases) {
      const result = run(['--root', root, '--out', out], repo, repo);
      expect(result.status, out).toBe(1);
      expect(result.stderr).toMatch(/^error: Refusing to empty /);
      expect(result.stderr).toContain(why);
      expect(result.all).not.toMatch(/at .*\.ts:\d+/);
    }
    expect(readFileSync(join(outside, 'keep.txt'), 'utf8')).toBe('mine');
    expect(readFileSync(join(repo, 'docs', 'keep.txt'), 'utf8')).toBe('mine');
    expect(existsSync(join(repo, '.git', 'HEAD'))).toBe(true);
  });

  it('writes the .swk-generated marker, and re-emits into a folder that has it', () => {
    const root = makeContentTree();
    const out = join(tempDir(), 'generated');
    expect(run(['--root', root, '--out', out]).status).toBe(0);
    expect(existsSync(join(out, '.swk-generated'))).toBe(true);
    expect(run(['--root', root, '--out', out]).status).toBe(0);
  });

  it('rejects an unknown option', () => {
    const result = run(['--nope']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('error: Unknown option "--nope".');
  });

  describe('--strict', () => {
    it('fails and writes nothing when neither origin/main nor main exists', () => {
      const root = makeContentTree();
      const base = dirname(root);
      git(base, 'init', '-q');
      const out = join(tempDir(), 'generated');
      const result = run(['--strict', '--root', root, '--out', out], base);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        'error: --strict needs origin/main or main to check the ID ledger history. Run git fetch origin main.',
      );
      expect(existsSync(out)).toBe(false);
    });

    it('treats a missing ledger on main as nothing shipped', () => {
      const root = makeContentTree();
      const base = dirname(root);
      git(base, 'init', '-q', '-b', 'main');
      writeFileSync(join(base, 'README.md'), 'x');
      git(base, 'add', '-A');
      git(base, 'commit', '-q', '-m', 'init');
      // The ledger exists only in the working tree, as it does after the first `content:lock`.
      writeFileSync(join(root, 'released-ids.txt'), `${collectIds(loadedIds()).join('\n')}\n`);
      const out = join(tempDir(), 'generated');
      expect(run(['--strict', '--root', root, '--out', out], base).status).toBe(0);
      expect(existsSync(join(out, 'catalog.ts'))).toBe(true);
    });

    it('catches a line deleted from released-ids.txt since main', () => {
      const root = makeContentTree((files) => {
        files['released-ids.txt'] = `${collectIds(loadedIds()).join('\n')}\n`;
      });
      const base = dirname(root);
      git(base, 'init', '-q', '-b', 'main');
      git(base, 'add', '-A');
      git(base, 'commit', '-q', '-m', 'ledger');
      const ledger = join(root, 'released-ids.txt');
      const lines = readFileSync(ledger, 'utf8').trim().split('\n');
      writeFileSync(ledger, `${lines.slice(1).join('\n')}\n`);
      const out = join(tempDir(), 'generated');
      const result = run(['--strict', '--root', root, '--out', out], base);
      expect(result.status).toBe(1);
      expect(result.all).toContain(`"${lines[0]}" was deleted from content/released-ids.txt.`);
      expect(existsSync(out)).toBe(false);
    });

    it('fails with a git error line, not "nothing shipped", when the ledger cannot be read', () => {
      const root = makeContentTree((files) => {
        files['released-ids.txt'] = `${collectIds(loadedIds()).join('\n')}\n`;
      });
      const base = dirname(root);
      git(base, 'init', '-q', '-b', 'main');
      git(base, 'add', '-A');
      git(base, 'commit', '-q', '-m', 'ledger');
      const blob = execFileSync('git', ['rev-parse', 'main:content/released-ids.txt'], { cwd: base, encoding: 'utf8' }).trim();
      unlinkSync(join(base, '.git', 'objects', blob.slice(0, 2), blob.slice(2)));
      const out = join(tempDir(), 'generated');
      const result = run(['--strict', '--root', root, '--out', out], base);
      expect(result.status).toBe(1);
      expect(result.stderr).toMatch(/^error: Couldn't read released-ids\.txt from main: /);
      expect(existsSync(out)).toBe(false);
    });

    it('reports a git failure other than an unknown ref as an error', () => {
      const root = makeContentTree();
      const base = dirname(root);
      // `git rev-parse` fails with a real error (not a repo), so this is not "ref missing".
      const result = run(['--strict', '--root', root, '--out', join(tempDir(), 'generated')], base);
      expect(result.status).toBe(1);
      expect(result.stderr).toMatch(/^error: Couldn't check origin\/main: /);
    });

    it('prefers origin/main over main', () => {
      const ids = collectIds(loadedIds());
      const root = makeContentTree((files) => {
        files['released-ids.txt'] = `${ids.join('\n')}\n`;
      });
      const base = dirname(root);
      const ledger = join(root, 'released-ids.txt');
      git(base, 'init', '-q', '-b', 'main');
      writeFileSync(ledger, `${[...ids, 'lesson:main-only'].join('\n')}\n`);
      git(base, 'add', '-A');
      git(base, 'commit', '-q', '-m', 'main ledger');
      git(base, 'checkout', '-q', '-b', 'remote-tip');
      writeFileSync(ledger, `${[...ids, 'lesson:origin-only'].join('\n')}\n`);
      git(base, 'commit', '-q', '-am', 'origin ledger');
      git(base, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
      git(base, 'checkout', '-q', 'main');
      writeFileSync(ledger, `${ids.join('\n')}\n`);
      const result = run(['--strict', '--root', root, '--out', join(tempDir(), 'generated')], base);
      expect(result.status).toBe(1);
      expect(result.all).toContain('"lesson:origin-only" was deleted');
      expect(result.all).not.toContain('lesson:main-only');
    });

    it('does not look at git without --strict', () => {
      const root = makeContentTree();
      expect(run(['--root', root, '--out', join(tempDir(), 'generated')]).status).toBe(0);
    });
  });

  describe('--lock', () => {
    it('writes released-ids.txt and says how many IDs it added', () => {
      const root = makeContentTree();
      const count = collectIds(loadedIds(root)).length;
      const result = run(['--lock', '--root', root, '--out', join(tempDir(), 'generated')]);
      expect(result.status).toBe(0);
      expect(result.stdout).toContain(`content:lock: added ${count} IDs`);
      const written = readFileSync(join(root, 'released-ids.txt'), 'utf8').trim().split('\n');
      expect(written).toHaveLength(count);
      expect(written).toEqual([...written].sort());
      const again = run(['--lock', '--root', root, '--out', join(tempDir(), 'generated')]);
      expect(again.stdout).toContain('content:lock: added 0 IDs');
    });

    it('counts only the keys actually added, with singular and plural', () => {
      const ids = collectIds(loadedIds());
      const lockWith = (lines: string[]) => {
        const root = makeContentTree((files) => {
          files['released-ids.txt'] = `${lines.join('\n')}\n`;
        });
        return run(['--lock', '--root', root, '--out', join(tempDir(), 'generated')]).stdout;
      };
      expect(lockWith(ids.slice(1))).toContain('content:lock: added 1 ID\n');
      expect(lockWith(ids.slice(2))).toContain('content:lock: added 2 IDs\n');
      // Repeated lines in the old ledger count once, so they don't hide a new ID.
      expect(lockWith([...ids.slice(1), ...ids.slice(1)])).toContain('content:lock: added 1 ID\n');
    });

    it('rewrites an unsorted, duplicated, CRLF ledger as sorted, unique, LF lines with a final newline', () => {
      const ids = collectIds(loadedIds());
      const messy = `${[...ids].reverse().concat(ids[0] as string).join('\r\n')}\r\n`;
      const root = makeContentTree((files) => {
        files['released-ids.txt'] = messy;
      });
      const result = run(['--lock', '--root', root, '--out', join(tempDir(), 'generated')]);
      expect(result.status).toBe(0);
      expect(result.stdout).toMatch(/isn't sorted\. Run npm run content:lock\./);
      expect(readFileSync(join(root, 'released-ids.txt'), 'utf8')).toBe(`${ids.join('\n')}\n`);
    });

    it('writes nothing when there are errors', () => {
      const root = makeContentTree((files) => {
        delete (files['courses/c1/u1/l1/lesson.yaml'] as { steps: { body?: string }[] }).steps[0]?.body;
      });
      expect(run(['--lock', '--root', root, '--out', join(tempDir(), 'generated')]).status).toBe(1);
      expect(existsSync(join(root, 'released-ids.txt'))).toBe(false);
    });
  });
}, 30_000); // each test spawns real node (and git) processes, so don't depend on machine load

/** The bundle of a fresh valid tree, for its IDs. */
function loadedIds(root: string = makeContentTree()) {
  const { bundle } = loadContent(root);
  if (bundle === null) throw new Error('fixture failed to load');
  return bundle;
}
