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

function parseHeader(markdown) {
  const marker = markdown.indexOf('<!-- progress-header');
  if (marker === -1) return null;
  const after = markdown.slice(marker);
  const header = {};
  for (const [key, label] of FIELDS) {
    const match = after.match(new RegExp(`^- \\*\\*${label}:\\*\\*[ \\t]*(.*)$`, 'm'));
    if (!match) return null;
    header[key] = match[1].trim();
  }
  return header;
}

/** @param {string} markdown */
export function readHeader(markdown) {
  const header = parseHeader(markdown);
  if (!header) throw new Error('No progress-header comment with the four fields (Status, Active, Next, Waiting on).');
  return header;
}

// Maps "docs/<feature>/PROGRESS.md" to that feature's row in the root Status table.
function readStatusRows(rootMarkdown) {
  const rows = new Map();
  for (const line of rootMarkdown.split('\n')) {
    if (!line.trimStart().startsWith('|')) continue;
    const link = line.match(/\]\((docs\/[^)\s]+\/PROGRESS\.md)\)/);
    if (!link) continue;
    const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
    const [, status, active, next, waitingOn] = cells;
    rows.set(link[1], { status, active, next, waitingOn });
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
        .map((entry) => entry.name)
        .sort()
    : [];

  for (const feature of features) {
    const path = `docs/${feature}/PROGRESS.md`;
    const header = parseHeader(readFileSync(join(root, path), 'utf8'));
    if (!header) {
      messages.push(`${path}: missing the progress-header comment or one of its four fields.`);
      continue;
    }
    const row = rows.get(path);
    if (!row) {
      messages.push(`${path}: no row in the root Status table links to this file.`);
      continue;
    }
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
