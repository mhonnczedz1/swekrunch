// The released-ID ledger: IDs never change and are never reused once shipped. `content/released-ids.txt`
// is a sorted, append-only list of shipped IDs. Pure functions only; `load.ts` reads the files.
import { LedgerKeySchema } from '../schema/meta.ts';
import type { LedgerKey, Retired } from '../schema/meta.ts';
import type { ContentBundle } from '../types.ts';

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Sorted and without repeats. */
function sortedUnique(keys: Iterable<LedgerKey>): LedgerKey[] {
  return [...new Set(keys)].sort(byText);
}

/** Every ID the content holds, as ledger keys, sorted. A check step counts as a question, a rule step as a rule. */
export function collectIds(bundle: ContentBundle): LedgerKey[] {
  const keys: LedgerKey[] = [];
  for (const course of bundle.courses) keys.push(`course:${course.id}`);
  for (const unit of bundle.units) keys.push(`unit:${unit.id}`);
  for (const lesson of bundle.lessons) {
    keys.push(`lesson:${lesson.id}`);
    for (const step of lesson.steps) {
      if (step.kind === 'check') keys.push(`question:${step.id}`);
      else if (step.kind === 'rule') keys.push(`rule:${step.id}`);
      else keys.push(`step:${lesson.id}#${step.id}`);
    }
    for (const question of lesson.pool) keys.push(`question:${question.id}`);
  }
  for (const mock of bundle.mocks) {
    keys.push(`mock:${mock.id}`);
    for (const step of mock.steps) keys.push(`mock-step:${mock.id}#${step.id}`);
  }
  for (const entry of bundle.faq) keys.push(`faq:${entry.id}`);
  return sortedUnique(keys);
}

export type LedgerEntry = { key: LedgerKey; line: number };
export type LedgerProblem = { line: number; message: string };

/** The valid keys of a ledger with their 1-based lines, and one problem per line that isn't a key. Blank lines are ignored. */
export function readLedger(text: string): { entries: LedgerEntry[]; problems: LedgerProblem[] } {
  const entries: LedgerEntry[] = [];
  const problems: LedgerProblem[] = [];
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (line === '') return;
    const result = LedgerKeySchema.safeParse(line);
    if (result.success) entries.push({ key: result.data, line: i + 1 });
    else problems.push({ line: i + 1, message: result.error.issues[0]?.message ?? `"${line}" is not an ID.` });
  });
  return { entries, problems };
}

/**
 * Format problems in a ledger that `content:lock` fixes: CRLF line endings, lines out of order, and repeated
 * lines. Each kind is reported once, at its first offending line (the second occurrence for a repeat).
 * Blank lines are ignored. Lines are compared as written (trimmed), the order `content:lock` writes them in.
 */
export function ledgerFormatProblems(text: string): { line: number; kind: 'crlf' | 'unsorted' | 'duplicate' }[] {
  const found = new Map<'crlf' | 'unsorted' | 'duplicate', number>();
  const note = (kind: 'crlf' | 'unsorted' | 'duplicate', line: number): void => {
    if (!found.has(kind)) found.set(kind, line);
  };
  const seen = new Set<string>();
  let previous: string | null = null;
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (raw.endsWith('\r')) note('crlf', i + 1);
    if (line === '') return;
    if (seen.has(line)) note('duplicate', i + 1);
    else if (previous !== null && byText(previous, line) > 0) note('unsorted', i + 1);
    seen.add(line);
    previous = line;
  });
  return [...found].map(([kind, line]) => ({ kind, line })).sort((a, b) => a.line - b.line);
}

/** The keys of a ledger, sorted and unique. Lines that aren't keys are skipped (`readLedger` reports them). */
export function parseLedger(text: string): LedgerKey[] {
  return sortedUnique(readLedger(text).entries.map((entry) => entry.key));
}

/** The sorted union, one key per line with a trailing newline. A shipped line is never dropped. */
export function mergeLedger(released: readonly LedgerKey[], current: readonly LedgerKey[]): string {
  const merged = sortedUnique([...released, ...current]);
  return merged.length === 0 ? '' : `${merged.join('\n')}\n`;
}

/**
 * - `gone`: shipped, no longer in the content, and not retired.
 * - `reused`: retired and shipped, yet in the content again. A retired ID that never shipped may be used.
 * - `unreleased`: in the content but not in the ledger yet.
 */
export function diffIds(input: {
  current: readonly LedgerKey[];
  released: readonly LedgerKey[];
  retired: Retired;
}): { gone: LedgerKey[]; reused: LedgerKey[]; unreleased: LedgerKey[] } {
  const current = new Set(input.current);
  const released = new Set(input.released);
  const retired = new Set(input.retired.retired.map((entry) => entry.id));
  return {
    gone: sortedUnique([...released].filter((key) => !current.has(key) && !retired.has(key))),
    reused: sortedUnique([...retired].filter((key) => current.has(key) && released.has(key))),
    unreleased: sortedUnique([...current].filter((key) => !released.has(key))),
  };
}

/** The non-blank lines of a ledger, trimmed. Not validated, so a removed line is caught whatever it held. */
const ledgerLines = (text: string): string[] =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');

/** Lines in the previous ledger that the next one no longer has, sorted. */
export function ledgerRemovals(previous: string, next: string): LedgerKey[] {
  const kept = new Set(ledgerLines(next));
  return sortedUnique(ledgerLines(previous).filter((line) => !kept.has(line)));
}
