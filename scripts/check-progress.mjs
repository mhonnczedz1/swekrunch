// Checks the root PROGRESS.md Status table against each docs/<feature>/PROGRESS.md header.
// Plain Node, no dependencies. Run as `npm run progress:check`.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const FIELDS = [
  ['status', 'Status'],
  ['active', 'Active'],
  ['next', 'Next'],
  ['waitingOn', 'Waiting on'],
];

// The header is the four "- **Field:** value" lines directly after the progress-header comment, in order.
function parseHeader(markdown) {
  const comment = markdown.match(/<!--\s*progress-header[\s\S]*?-->[ \t]*\r?\n/);
  if (!comment) return null;
  const lines = markdown.slice(comment.index + comment[0].length).split(/\r?\n/);
  const header = {};
  for (const [index, [key, label]] of FIELDS.entries()) {
    const match = (lines[index] ?? '').match(new RegExp(`^- \\*\\*${label}:\\*\\*[ \\t]*(.*)$`));
    if (!match) return null;
    header[key] = match[1].trim();
  }
  return header;
}

/** @param {string} markdown */
export function readHeader(markdown) {
  const header = parseHeader(markdown);
  if (!header) {
    throw new Error('No progress-header comment followed directly by the four fields (Status, Active, Next, Waiting on).');
  }
  return header;
}

// Splits a table row on unescaped pipes and unescapes "\|" in each cell.
function splitCells(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/(?<!\\)\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replaceAll('\\|', '|'));
}

// Maps "docs/<feature>/PROGRESS.md" to the root Status table rows that link it (normally exactly one).
function readStatusRows(rootMarkdown) {
  const rows = new Map();
  for (const line of rootMarkdown.split('\n')) {
    if (!line.trimStart().startsWith('|')) continue;
    const link = line.match(/\]\((docs\/[^)\s]+\/PROGRESS\.md)\)/);
    if (!link) continue;
    rows.set(link[1], [...(rows.get(link[1]) ?? []), splitCells(line)]);
  }
  return rows;
}

/**
 * @param {string} root
 * @returns {string[]} one message per mismatch, [] when everything agrees
 */
export function checkProgress(root) {
  const messages = [];
  const rootFile = join(root, 'PROGRESS.md');
  const rows = readStatusRows(existsSync(rootFile) ? readFileSync(rootFile, 'utf8') : '');
  const docsDir = join(root, 'docs');
  const features = existsSync(docsDir)
    ? readdirSync(docsDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && existsSync(join(docsDir, entry.name, 'PROGRESS.md')))
        .map((entry) => `docs/${entry.name}/PROGRESS.md`)
        .sort()
    : [];

  for (const path of rows.keys()) {
    if (!features.includes(path)) {
      messages.push(`${path}: the root Status table links to this file but it does not exist.`);
    }
  }

  for (const path of features) {
    const header = parseHeader(readFileSync(join(root, path), 'utf8'));
    if (!header) {
      messages.push(`${path}: missing the progress-header comment, or the four fields do not directly follow it in order.`);
      continue;
    }
    const matches = rows.get(path) ?? [];
    if (matches.length === 0) {
      messages.push(`${path}: no row in the root Status table links to this file.`);
      continue;
    }
    if (matches.length > 1) {
      messages.push(`${path}: duplicate row in the root Status table.`);
      continue;
    }
    const cells = matches[0];
    if (cells.length !== 5) {
      messages.push(`${path}: its root Status table row has ${cells.length} cells, expected 5.`);
      continue;
    }
    const [, status, active, next, waitingOn] = cells;
    const row = { status, active, next, waitingOn };
    for (const [key, label] of FIELDS) {
      if (header[key] !== row[key]) {
        messages.push(`${path}: ${label} is "${header[key]}" but the root Status table says "${row[key]}".`);
      }
    }
  }
  return messages;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const messages = checkProgress(root);
  for (const message of messages) console.error(message);
  if (messages.length > 0) process.exit(1);
  console.log('progress:check: root Status table matches every feature header.');
}
