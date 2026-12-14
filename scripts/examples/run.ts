// Runs every lesson example: static checks, then pytest per example, `node --test` per example,
// and `go test ./...` once over the Go module rooted at content/.
//
//   node scripts/examples/run.ts [--root <dir>] [--venv <dir>]
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { EXAMPLE_FILES, isFile } from '../../src/content/build/examples.ts';
import { checkExample, findExamples, LANGUAGES } from './checks.ts';
import type { Failure, Language } from './checks.ts';
import { readPins, toolchainProblems } from './toolchains.ts';

type Options = { root: string; venv: string; env: NodeJS.ProcessEnv; log: (text: string) => void };

const ENV_ALLOWLIST = [
  'PATH', 'HOME', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TMPDIR', 'TZ', 'TERM',
  'GOROOT', 'GOPATH', 'GOCACHE', 'GOMODCACHE', 'GOENV',
];

/**
 * The environment example code runs with: only the allowlisted variables of `parent` (the tools'
 * own needs), so a token or secret in the parent's environment is never visible to an example.
 */
export function exampleEnv(parent: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const env: Record<string, string> = {};
  for (const name of ENV_ALLOWLIST) {
    const value = parent[name];
    if (value !== undefined) env[name] = value;
  }
  return env as NodeJS.ProcessEnv; // NODE_ENV is only required by the repo's typing, not at run time
}

/**
 * One tool run: the exit code (null when it never started or was killed) and its stdout and stderr together.
 * The tool leads its own process group, and the whole group is killed once the tool returns (or times out),
 * so a process a test left running (a Python `Popen(['sleep', '600'])`) does not outlive the run.
 * Because the call is synchronous, Ctrl-C stops only the runner: a tool already running finishes or
 * times out (at most 5 minutes) on its own.
 */
export function runTool(
  command: string,
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
  timeoutMs = 300_000,
): { status: number | null; output: string; error?: string } {
  // `detached` works for spawnSync at run time, but @types/node leaves it out of the sync options.
  const options = { cwd, env, encoding: 'utf8', timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024, detached: true } as const;
  const result = spawnSync(command, args, options);
  if (result.pid !== undefined && result.pid > 0) {
    try {
      process.kill(-result.pid, 'SIGKILL');
    } catch {
      // ESRCH: nothing is left in the group.
    }
  }
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  return { status: result.status, output, ...(result.error !== undefined ? { error: result.error.message } : {}) };
}

/**
 * The `content/...` folders of the Go packages in `go test` output. Reads lines such as
 * `FAIL\tm/courses/c1/u1/l1/examples/go [build failed]` and `FAIL m/courses/... 0.1s`; a folder name may hold spaces. A bare `FAIL`,
 * `--- FAIL:` lines, and packages outside `goModule` are ignored.
 */
export function goFailures(output: string, goModule: string): string[] {
  const folders = new Set<string>();
  // The package is everything after FAIL up to a trailing "\t<time>", " [... failed]", " <time>s", or "(cached)".
  const failLine = /^FAIL[ \t]+(.+?)(?:[ \t]+\[[^\]\n]*failed\]|[ \t]+\(cached\)|[ \t]+[\d.]+s)?[ \t\r]*$/gm;
  for (const match of output.matchAll(failLine)) {
    const pkg = match[1] as string;
    if (pkg.startsWith(`${goModule}/`)) folders.add(`content/${pkg.slice(goModule.length + 1)}`);
  }
  return [...folders];
}

export function formatSummary(examples: number, failures: Failure[]): string {
  if (failures.length === 0) {
    return `examples: ${examples} ${examples === 1 ? 'example' : 'examples'}, all tests passed in python, javascript, and go.`;
  }
  const lines = failures.map((failure) => `  ${(failure.language ?? 'examples').padEnd(11)}${failure.text}`);
  return [`examples: ${failures.length} ${failures.length === 1 ? 'failure' : 'failures'}`, ...lines].join('\n');
}

export function runExamples(opts: Options): { examples: number; failures: Failure[] } {
  const root = resolve(opts.root);
  const venv = resolve(opts.venv);
  const env = exampleEnv(opts.env);
  const { log } = opts;
  const examples = findExamples(root);
  if (examples.length === 0) {
    return { examples: 0, failures: [{ language: null, text: 'No examples found under content/courses.' }] };
  }

  const failures: Failure[] = [];
  for (const example of examples) failures.push(...checkExample(example));

  const problems = toolchainProblems(root, venv, env);
  for (const language of LANGUAGES) {
    const problem = problems[language];
    if (problem !== undefined) failures.push({ language, text: problem });
  }

  /** Logs the tool's output under its header, and records a failure when it did not exit 0. */
  const report = (language: Language, header: string, folder: string, result: ReturnType<typeof runTool>, failed: string): boolean => {
    log(`-- ${language}  ${header}`);
    if (result.output !== '') log(result.output.replace(/\n$/, ''));
    if (result.error !== undefined) {
      log(`Could not run it: ${result.error}`);
      failures.push({ language, text: `${folder}: couldn't run (${result.error}).` });
      return false;
    }
    if (result.status !== 0) {
      failures.push({ language, text: failed });
      return false;
    }
    return true;
  };

  for (const example of examples) {
    const folder = `${example.rel}/examples`;
    if (problems.python === undefined && EXAMPLE_FILES.python.every((name) => isFile(join(example.lessonDir, name)))) {
      const result = runTool(
        join(venv, 'bin/python'),
        ['-m', 'pytest', '-q', '-p', 'no:cacheprovider', 'test_solution.py'],
        join(example.lessonDir, 'examples/python'),
        { ...env, PYTHONDONTWRITEBYTECODE: '1' },
      );
      report('python', `${folder}/python`, `${folder}/python`, result, `${folder}/python: tests failed (see the output above).`);
    }
  }

  for (const example of examples) {
    const folder = `${example.rel}/examples`;
    if (EXAMPLE_FILES.javascript.every((name) => isFile(join(example.lessonDir, name)))) {
      const result = runTool(process.execPath, ['--test', `${folder}/javascript/solution.test.js`], root, env);
      report('javascript', `${folder}/javascript`, `${folder}/javascript`, result, `${folder}/javascript: tests failed (see the output above).`);
    }
  }

  if (problems.go === undefined) {
    const content = join(root, 'content');
    const goEnv = { ...env, GOTOOLCHAIN: 'local', GOPROXY: 'off', GOWORK: 'off' };
    const fmt = runTool('gofmt', ['-l', 'courses'], content, goEnv);
    const unformatted = fmt.output.split('\n').filter((line) => line.endsWith('.go'));
    if (fmt.status === 0 && fmt.error === undefined) {
      log('-- go  content/courses (gofmt -l)');
      if (fmt.output !== '') log(fmt.output.replace(/\n$/, ''));
      for (const file of unformatted) {
        failures.push({ language: 'go', text: `content/${file} isn't gofmt-formatted. Run: gofmt -w content/${file}` });
      }
    } else {
      report('go', 'content/courses (gofmt -l)', 'content/courses', fmt, 'gofmt failed in content/courses (see the output above).');
    }

    const test = runTool('go', ['test', './...'], content, goEnv);
    log('-- go  content (go test ./...)');
    if (test.output !== '') log(test.output.replace(/\n$/, ''));
    if (test.error !== undefined) {
      log(`Could not run it: ${test.error}`);
      failures.push({ language: 'go', text: `content: couldn't run go test (${test.error}).` });
    } else if (test.status !== 0) {
      const folders = goFailures(test.output, readPins(root).goModule);
      if (folders.length === 0) {
        failures.push({ language: 'go', text: 'go test ./... failed in content/ (see the output above).' });
      }
      for (const folder of folders) failures.push({ language: 'go', text: `${folder}: tests failed (see the output above).` });
    }
  }
  return { examples: examples.length, failures };
}

function main(argv: string[]): number {
  const flag = (name: string): string | undefined => {
    const at = argv.indexOf(name);
    return at >= 0 ? argv[at + 1] : undefined;
  };
  for (const name of ['--root', '--venv']) {
    if (argv.includes(name) && flag(name) === undefined) {
      console.error(`examples: ${name} needs a path.`);
      return 1;
    }
  }
  const root = resolve(flag('--root') ?? join(import.meta.dirname, '../..'));
  const venv = resolve(flag('--venv') ?? join(root, '.venv'));
  const { examples, failures } = runExamples({ root, venv, env: process.env, log: (text) => console.log(text) });
  console.log(`\n${formatSummary(examples, failures)}`);
  return failures.length > 0 ? 1 : 0;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === import.meta.filename) {
  process.exitCode = main(process.argv.slice(2));
}
