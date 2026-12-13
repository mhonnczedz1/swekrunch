import { LineCounter, isAlias, isMap, isScalar, isSeq, parseDocument, visit } from 'yaml';
import type { Document, Scalar } from 'yaml';
import type { z } from 'zod';
import { STEP_KINDS } from '../schema/lesson.ts';
import type { ContentIssue } from './issues.ts';

export type YamlPath = readonly (string | number)[];

export type YamlLocation = {
  /** 1-based line of the value (or of its key, for a map or list). */
  line: number;
  /** 1-based column on that line. */
  column: number;
  /**
   * First line of a scalar's text. For a `|` or `>` block scalar that is the line after the
   * indicator; for everything else it equals `line`. Only a `|` literal block keeps its line
   * breaks, so only there do markdown errors get an exact line (a `>` folded block joins its lines, so
   * its errors are reported on `line`, the field's first line, not on `contentLine`).
   */
  contentLine: number;
};

export type YamlDoc = {
  file: string;
  /** The parsed value, or `null` when the text is empty or does not parse. */
  data: unknown;
  /** Tabs, curly quotes, and YAML syntax problems, in file order. */
  issues: ContentIssue[];
  /** True when the YAML parser itself failed, so `data` cannot be trusted. */
  parseFailed: boolean;
  /**
   * Where the value at `path` starts, or its nearest existing parent when the key is missing.
   * With `'key'`, the position of the key itself (used for unknown fields).
   */
  locate(path: YamlPath, target?: 'key'): YamlLocation;
};

const TAB_MESSAGE = 'Tab character. Indent with spaces.';
const CURLY_MESSAGE = 'Curly quote. Use a straight quote (" or \').';
const BAD_CHARACTER = /\t|[‘’“”]/;

function bySpot(a: ContentIssue, b: ContentIssue): number {
  return a.line - b.line || a.column - b.column;
}

/** One error per line that holds a tab or a curly quote, at the first such column. */
function scanText(file: string, text: string): ContentIssue[] {
  const issues: ContentIssue[] = [];
  text.split('\n').forEach((line, i) => {
    const at = line.search(BAD_CHARACTER);
    if (at < 0) return;
    issues.push({
      severity: 'error',
      file,
      line: i + 1,
      column: at + 1,
      message: line[at] === '\t' ? TAB_MESSAGE : CURLY_MESSAGE,
    });
  });
  return issues;
}

/** The YAML library appends " at line N, column M:" and a code snippet; the issue already carries the spot. */
function plainYamlMessage(message: string): string {
  return (message.split(/ at line \d+, column \d+:/)[0] ?? message).split('\n')[0] ?? message;
}

/** The name of the key that starts at `offset`, found by walking the document. */
function keyNameAt(doc: Document.Parsed, text: string, offset: number): string {
  let name: string | undefined;
  visit(doc, {
    Pair(_, pair) {
      if (isScalar(pair.key) && pair.key.range?.[0] === offset) {
        name = String(pair.key.value);
        return visit.BREAK;
      }
      return undefined;
    },
  });
  return name ?? (text.slice(offset).split(':')[0] ?? '').trim().replace(/^["']|["']$/g, '');
}

export function readYaml(file: string, text: string): YamlDoc {
  const lineCounter = new LineCounter();
  const doc = parseDocument(text, { uniqueKeys: true, lineCounter });
  const issues = scanText(file, text);
  const flagged = new Set(issues.map((issue) => issue.line));

  const addYamlIssue = (
    severity: ContentIssue['severity'],
    error: { code: string; message: string; pos: [number, number]; linePos?: readonly { line: number; col: number }[] },
  ) => {
    const spot = error.linePos?.[0] ?? lineCounter.linePos(error.pos[0]);
    const line = spot.line;
    const column = 'col' in spot ? spot.col : 1;
    if (flagged.has(line)) return;
    const message =
      error.code === 'DUPLICATE_KEY'
        ? `Duplicate key "${keyNameAt(doc, text, error.pos[0])}".`
        : `YAML syntax: ${plainYamlMessage(error.message)}`;
    issues.push({ severity, file, line, column, message });
  };
  for (const error of doc.errors) addYamlIssue('error', error);
  for (const warning of doc.warnings) addYamlIssue('warning', warning);

  let parseFailed = doc.errors.length > 0;
  let data: unknown = null;
  if (!parseFailed) {
    try {
      data = doc.toJS();
    } catch (error) {
      parseFailed = true;
      issues.push({
        severity: 'error',
        file,
        line: 1,
        column: 1,
        message: `YAML syntax: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
  }
  issues.sort(bySpot);

  const position = (offset: number): { line: number; column: number } => {
    const { line, col } = lineCounter.linePos(offset);
    return { line, column: col };
  };

  function locate(path: YamlPath, target?: 'key'): YamlLocation {
    let node: unknown = doc.contents;
    let keyNode: Scalar | null = null;
    let exact = true;

    for (const segment of path) {
      let current: unknown = node;
      if (isAlias(current)) current = current.resolve(doc);
      let next: unknown;
      let nextKey: Scalar | null = null;
      if (isMap(current)) {
        const pair = current.items.find((p) => isScalar(p.key) && String(p.key.value) === String(segment));
        if (!pair) {
          exact = false;
          break;
        }
        next = pair.value;
        nextKey = isScalar(pair.key) ? pair.key : null;
      } else if (isSeq(current) && typeof segment === 'number' && segment < current.items.length) {
        next = current.items[segment];
      } else {
        exact = false;
        break;
      }
      node = next;
      keyNode = nextKey;
    }

    const rangeStart = (n: unknown): number | undefined =>
      n !== null && typeof n === 'object' && 'range' in n
        ? ((n as { range?: [number, number, number] | null }).range?.[0] ?? undefined)
        : undefined;

    let offset: number | undefined;
    if (target === 'key' && exact && keyNode) {
      offset = rangeStart(keyNode);
    } else if (node === null || node === undefined) {
      // `key:` with nothing after it (or an empty document): point at the key if there is one.
      offset = rangeStart(keyNode);
    } else if (isScalar(node)) {
      const range = node.range;
      const empty = range !== null && range !== undefined && range[0] === range[1];
      offset = empty && keyNode ? rangeStart(keyNode) : rangeStart(node);
    } else if (isMap(node) || isSeq(node)) {
      offset = keyNode ? rangeStart(keyNode) : rangeStart(node);
    } else {
      offset = rangeStart(node);
    }

    const { line, column } = position(offset ?? 0);
    let contentLine = line;
    if (
      target !== 'key' &&
      exact &&
      isScalar(node) &&
      (node.type === 'BLOCK_LITERAL' || node.type === 'BLOCK_FOLDED')
    ) {
      contentLine = position(rangeStart(node) ?? 0).line + 1;
    }
    return { line, column, contentLine };
  }

  return { file, data, issues, parseFailed, locate };
}

// ---------------------------------------------------------------------------
// Zod issues in plain words
// ---------------------------------------------------------------------------

/** Fields that always hold a fixed number of items (a tuple), so both "too few" and "too many" read the same. */
const EXACT_ITEM_FIELDS = new Set(['hints']);

function valueAt(root: unknown, path: readonly PropertyKey[]): unknown {
  let current = root;
  for (const segment of path) {
    if (current === null || typeof current !== 'object') return undefined;
    current = (current as Record<PropertyKey, unknown>)[segment];
  }
  return current;
}

/** `title`, or `points` item 2 when the path ends in a list index. Empty at the document root. */
function fieldLabel(path: readonly PropertyKey[]): string {
  const last = path[path.length - 1];
  if (typeof last === 'string') return `\`${last}\``;
  if (typeof last === 'number') {
    const before = path[path.length - 2];
    return typeof before === 'string' ? `\`${before}\` item ${last + 1}` : `item ${last + 1}`;
  }
  return '';
}

function items(count: number | bigint): string {
  return `${count} item${count === 1 || count === 1n ? '' : 's'}`;
}

/**
 * One Zod issue as a plain sentence. `root` is the parsed YAML; it lets the message name a value that
 * Zod does not keep (such as the unknown step kind) and tell a missing key from a wrong type.
 */
export function zodMessage(issue: z.core.$ZodIssue, root?: unknown): string {
  const path = issue.path;
  const field = fieldLabel(path);
  const tick = (name: string) => `\`${name}\``;
  const generic = () => (field ? `${field}: ${issue.message}` : issue.message);
  const last = path[path.length - 1];

  switch (issue.code) {
    case 'unrecognized_keys':
      return issue.keys.length === 1
        ? `Unknown field ${tick(issue.keys[0] ?? '')}.`
        : `Unknown fields ${issue.keys.map(tick).join(', ')}.`;

    case 'invalid_type': {
      const missing =
        root === undefined
          ? issue.message.endsWith('received undefined')
          : valueAt(root, path) === undefined;
      return missing && typeof last === 'string' ? `Missing ${tick(last)}.` : generic();
    }

    case 'invalid_union': {
      const discriminator = (issue as { discriminator?: string }).discriminator;
      if (discriminator === undefined) return generic();
      const options = (issue as { options?: readonly unknown[] }).options ?? [];
      const allowed = discriminator === 'kind' ? STEP_KINDS : options.map(String);
      const value = root === undefined ? undefined : valueAt(root, path);
      if (discriminator === 'kind') {
        return value === undefined
          ? `Missing ${tick('kind')}. Use one of: ${allowed.join(', ')}.`
          : `Unknown step kind ${tick(String(value))}. Use one of: ${allowed.join(', ')}.`;
      }
      return value === undefined
        ? `Missing ${tick(discriminator)}. Use one of: ${allowed.join(', ')}.`
        : `Unknown ${tick(discriminator)} ${tick(String(value))}. Use one of: ${allowed.join(', ')}.`;
    }

    case 'too_small':
    case 'too_big': {
      if (issue.origin !== 'array' || !field) return generic();
      const count = issue.code === 'too_small' ? issue.minimum : issue.maximum;
      if (typeof last === 'string' && EXACT_ITEM_FIELDS.has(last)) {
        return `${field} needs exactly ${items(count)}.`;
      }
      return `${field} needs at ${issue.code === 'too_small' ? 'least' : 'most'} ${items(count)}.`;
    }

    default:
      return generic();
  }
}

/**
 * Validates the parsed YAML with a Zod schema and turns every problem into a located issue.
 * `issues` holds the reader's issues (tabs, curly quotes, syntax) followed by the schema's, in file order.
 * `value` is set only when the schema accepts the data, so a caller should still fail on any error issue.
 * When the YAML itself does not parse, the schema is skipped: its complaints would only be noise.
 */
export function parseWith<T>(schema: z.ZodType<T>, doc: YamlDoc): { value: T | null; issues: ContentIssue[] } {
  const result = parseWithRaw(schema, doc);
  return { value: result.value, issues: dedupe(result.issues) };
}

/** The issues without exact repeats (same file, line, column, and message), keeping the first of each. */
function dedupe(issues: ContentIssue[]): ContentIssue[] {
  const seen = new Set<string>();
  return issues.filter((i) => {
    const key = JSON.stringify([i.severity, i.file, i.line, i.column, i.message]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function parseWithRaw<T>(schema: z.ZodType<T>, doc: YamlDoc): { value: T | null; issues: ContentIssue[] } {
  const issues = [...doc.issues];
  if (doc.parseFailed) return { value: null, issues };

  const error = (line: number, column: number, message: string): ContentIssue => ({
    severity: 'error',
    file: doc.file,
    line,
    column,
    message,
  });

  if (doc.data === null || doc.data === undefined) {
    issues.push(error(1, 1, 'The file is empty.'));
    return { value: null, issues: issues.sort(bySpot) };
  }

  const result = schema.safeParse(doc.data);
  if (result.success) return { value: result.data, issues };

  // A tab or curly quote already explains whatever the schema says about that line, so drop the echo.
  // A "Missing" error is the exception: a quote on the line doesn't explain a field that isn't there.
  const flagged = new Set(
    doc.issues.filter((i) => i.message === TAB_MESSAGE || i.message === CURLY_MESSAGE).map((i) => i.line),
  );
  const before = issues.length;
  for (const issue of result.error.issues) {
    if (issue.code === 'unrecognized_keys') {
      for (const key of issue.keys) {
        const { line, column } = doc.locate([...issue.path, key] as YamlPath, 'key');
        issues.push(error(line, column, zodMessage({ ...issue, keys: [key] }, doc.data)));
      }
      continue;
    }
    const { line, column } = doc.locate(issue.path as YamlPath);
    issues.push(error(line, column, zodMessage(issue, doc.data)));
  }
  const kept = issues.filter((issue, i) => i < before || !flagged.has(issue.line) || issue.message.startsWith('Missing'));
  return { value: null, issues: kept.sort(bySpot) };
}
