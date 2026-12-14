// The body markdown subset: paragraphs, ## and ### headings, **bold**, *italic*,
// `code`, - and 1. lists, https links, :::card / :::analogy containers (one level),
// and figure lines. Any other markdown (tables, quotes, rules, ~~strike~~, _underscore_ emphasis,
// reference links, task lists, indented code) is an error, never literal text. Pure and dependency free: Node loads this file with type
// stripping, and the client bundles it.

export type MdInline =
  | { t: 'text' | 'code'; v: string }
  | { t: 'strong' | 'em'; c: MdInline[] }
  | { t: 'link'; href: string; c: MdInline[] };

export type MdBlock =
  | { t: 'p'; c: MdInline[] }
  | { t: 'h'; level: 2 | 3; c: MdInline[] }
  | { t: 'list'; ordered: boolean; items: MdInline[][] }
  | { t: 'card'; tone: 'card' | 'analogy'; title: string | null; blocks: MdBlock[] }
  | { t: 'figure'; key: string | null };

/**
 * Where and what went wrong. `line` and `column` are 1-based positions inside the source string
 * that was parsed. `column` counts UTF-16 code units (JavaScript string indices), not characters,
 * so an emoji such as U+1F642 counts as 2.
 */
export type MdError = { line: number; column: number; message: string };

const MSG = {
  html: "Raw HTML isn't allowed. Use **bold** or *italic*.",
  h1: 'Use ## or ### for headings. The step title is the top heading.',
  hDeep: 'Use ## or ### for headings.',
  hEmpty: 'Headings need text.',
  autolink: 'Write links as [text](https://...).',
  image: "Images aren't allowed. Use a figure.",
  linkScheme: 'Links must start with https://.',
  linkSpace: "Link addresses can't contain spaces.",
  linkEmpty: 'Links need text.',
  linkOpen: "This link isn't closed.",
  linkNested: "Links can't be nested.",
  cardOpen: "This card isn't closed. End it with a ::: line.",
  cardNested: "Cards can't be nested.",
  cardStray: 'This ::: has no card to close.',
  cardUnknown: 'Unknown container. Use :::card or :::analogy.',
  cardTitle: 'Card titles are plain text.',
  analogyTitle: ":::analogy doesn't take a title.",
  figure: 'A figure goes on its own line as [[figure]] or [[figure:key]].',
  fence: "Code blocks aren't allowed. Use inline code.",
  bullet: 'Use - for bullet lists.',
  listNested: "Lists can't be nested.",
  inlineOnly: 'Only inline markup is allowed here.',
  table: "Tables aren't allowed. Use a figure.",
  quote: "Block quotes aren't allowed. Use a card.",
  rule: "Horizontal rules aren't allowed. Start a new heading or card instead.",
  strike: "Strikethrough isn't allowed. Reword the text instead.",
  underscore: 'Use *italic* and **bold**, not underscores.',
  refLink: "Reference links aren't allowed. Write links as [text](https://...).",
  refDef: "Link definitions aren't allowed. Write links as [text](https://...).",
  task: "Task lists aren't allowed. Use a plain - list.",
  indentedCode: "Indented code isn't allowed. Use inline code.",
  headingClose: "Don't close a heading with #.",
  tooDeep: 'Markup is nested too deeply.',
} as const;

// Emphasis and link labels nest at most this deep. Deeper input gets one error and plain text,
// so hostile input can neither overflow the stack nor stall the parser.
const MAX_DEPTH = 32;

// A line of source text with where it sits in the original string.
// `ind` is the indent width (a tab counts as 4), when the line came from the raw source.
type SrcLine = { text: string; line: number; col: number; ind?: number };

// Lines joined with a single space, with a map from joined index back to line/column.
type Source = { text: string; segs: { start: number; line: number; col: number }[] };

/** The keys `[[figure:key]]` accepts. Step `figures:` records use the same rule. */
export const FIGURE_KEY = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const FIGURE_LINE = new RegExp(`^\\[\\[figure(?::(${FIGURE_KEY.source.slice(1, -1)}))?\\]\\]$`);
// Anything that looks like a figure line, in any case or spacing: the strict form above or an error.
const FIGURE_LIKE = /^\[\[\s*figure/i;
const FIGURE_LIKE_AT = /\[\[\s*figure/iy;
const TABLE_ROW = /^\|.*\|/;
const TABLE_SEPARATOR = /^\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)+\|?$/;
const HORIZONTAL_RULE = /^([-*_])(?:\s*\1){2,}$/;
const REF_DEF = /^\[[^\]]+\]:\s*\S/;
const TASK_ITEM = /^\[[ xX]\](?:\s|$)/;
const AUTOLINK = /<[A-Za-z][A-Za-z0-9+.-]*:[^\s<>]*>/y;
const HTML_TAG = /<\/?[A-Za-z][A-Za-z0-9-]*(?:\s[^<>]*)?\/?>|<!--/y;

function isWs(ch: string | undefined): boolean {
  return ch === undefined || ch === '' || /\s/.test(ch);
}

function isWordChar(ch: string | undefined): boolean {
  return ch !== undefined && /[\p{L}\p{N}]/u.test(ch);
}

function makeSource(lines: SrcLine[]): Source {
  const segs: Source['segs'] = [];
  let text = '';
  for (const l of lines) {
    if (text !== '') text += ' ';
    segs.push({ start: text.length, line: l.line, col: l.col });
    text += l.text;
  }
  return { text, segs };
}

function posAt(src: Source, index: number): { line: number; column: number } {
  // Binary search for the last segment that starts at or before the index.
  let lo = 0;
  let hi = src.segs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if ((src.segs[mid]?.start ?? 0) <= index) lo = mid;
    else hi = mid - 1;
  }
  const seg = src.segs[lo];
  return { line: seg ? seg.line : 1, column: (seg ? seg.col : 1) + index - (seg ? seg.start : 0) };
}

// Finds a closing run of # after whitespace at the end of heading text (`Title ##`). Scans back
// from the end, so it is linear however long the whitespace or hash runs are. `blank` is where
// the whitespace before the hashes starts, `hashes` where the hashes start.
function headingClose(content: string): { blank: number; hashes: number } | null {
  let hashes = content.length;
  while (hashes > 0 && content[hashes - 1] === '#') hashes--;
  if (hashes === content.length || hashes === 0 || !isWs(content[hashes - 1])) return null;
  let blank = hashes;
  while (blank > 0 && isWs(content[blank - 1])) blank--;
  return { blank, hashes };
}

function pushNode(nodes: MdInline[], node: MdInline): void {
  const last = nodes[nodes.length - 1];
  if (node.t === 'text' && last && last.t === 'text') last.v += node.v;
  else nodes.push(node);
}

function hasLink(nodes: MdInline[]): boolean {
  return nodes.some((n) => n.t === 'link' || ((n.t === 'strong' || n.t === 'em') && hasLink(n.c)));
}

type Span = { nodes: MdInline[]; next: number; closed: boolean };

function parseSource(src: Source, errors: MdError[]): MdInline[] {
  const s = src.text;
  const n = s.length;
  let htmlReported = false;
  let deepReported = false;

  const err = (index: number, message: string) => {
    errors.push({ ...posAt(src, index), message });
  };

  // Bracket and parenthesis pairs, matched once in a single pass (ignoring everything else), so
  // every lookup is O(1). A pair that closes past a span's end counts as unmatched in that span.
  let pairs: { square: Int32Array; round: Int32Array } | null = null;
  const getPairs = () => {
    if (pairs) return pairs;
    const square = new Int32Array(n).fill(-1);
    const round = new Int32Array(n).fill(-1);
    const sq: number[] = [];
    const rd: number[] = [];
    for (let k = 0; k < n; k++) {
      const c = s[k];
      if (c === '[') sq.push(k);
      else if (c === ']') {
        const o = sq.pop();
        if (o !== undefined) square[o] = k;
      } else if (c === '(') rd.push(k);
      else if (c === ')') {
        const o = rd.pop();
        if (o !== undefined) round[o] = k;
      }
    }
    pairs = { square, round };
    return pairs;
  };

  // For a character c, the first index at or after `from` holding c (or "]]" for c = ']'), else -1.
  const nextTable = new Map<string, Int32Array>();
  const nextOf = (needle: string, from: number): number => {
    let table = nextTable.get(needle);
    if (!table) {
      table = new Int32Array(n + 1).fill(-1);
      for (let k = n - 1; k >= 0; k--) {
        table[k] = s.startsWith(needle, k) ? k : (table[k + 1] ?? -1);
      }
      nextTable.set(needle, table);
    }
    return from >= n ? -1 : (table[from] ?? -1);
  };

  // Start indexes of the underscore runs that could close underscore emphasis: right-flanking,
  // so they follow non-whitespace and are not followed by a letter or digit.
  let closers: number[] | null = null;
  const underscoreCloser = (from: number, end: number): boolean => {
    if (!closers) {
      closers = [];
      for (let k = 0; k < n; k++) {
        if (s[k] !== '_') continue;
        let m = 1;
        while (k + m < n && s[k + m] === '_') m++;
        if (k > 0 && !isWs(s[k - 1]) && !isWordChar(s[k + m])) closers.push(k);
        k += m - 1;
      }
    }
    let lo = 0;
    let hi = closers.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((closers[mid] ?? 0) < from) lo = mid + 1;
      else hi = mid;
    }
    const found = closers[lo];
    return found !== undefined && found < end;
  };

  const tooDeep = (index: number) => {
    if (deepReported) return;
    deepReported = true;
    err(index, MSG.tooDeep);
  };

  // Parses s[start, end). `stop` is the emphasis delimiter that closes this span, if any.
  const parse = (start: number, end: number, stop: '**' | '*' | null, depth: number): Span => {
    const nodes: MdInline[] = [];
    let i = start;
    while (i < end) {
      const ch = s[i];

      if (ch === '`') {
        let run = 1;
        while (i + run < end && s[i + run] === '`') run++;
        let k = i + run;
        let found = -1;
        while (k < end) {
          if (s[k] === '`') {
            let m = 1;
            while (k + m < end && s[k + m] === '`') m++;
            if (m === run) {
              found = k;
              break;
            }
            k += m;
          } else k++;
        }
        if (found === -1) {
          err(i, "This ` isn't closed.");
          pushNode(nodes, { t: 'text', v: s.slice(i, i + run) });
          i += run;
        } else {
          nodes.push({ t: 'code', v: s.slice(i + run, found) });
          i = found + run;
        }
        continue;
      }

      if (ch === '*') {
        let run = 1;
        while (i + run < end && s[i + run] === '*') run++;
        const canClose = i > start && !isWs(s[i - 1]);
        const canOpen = i + run < end && !isWs(s[i + run]);
        if (stop === '**' && run >= 2 && canClose) return { nodes, next: i + 2, closed: true };
        if (stop === '*' && canClose && (run === 1 || !canOpen)) {
          return { nodes, next: i + 1, closed: true };
        }
        if (!canOpen) {
          pushNode(nodes, { t: 'text', v: s.slice(i, i + run) });
          i += run;
          continue;
        }
        if (depth >= MAX_DEPTH) {
          tooDeep(i);
          pushNode(nodes, { t: 'text', v: s.slice(i, i + run) });
          i += run;
          continue;
        }
        const kind = run >= 2 ? '**' : '*';
        const inner = parse(i + kind.length, end, kind, depth + 1);
        if (inner.closed) {
          nodes.push({ t: kind === '**' ? 'strong' : 'em', c: inner.nodes });
        } else {
          // When nesting was capped, the spans left open are a symptom, not a second mistake.
          if (!deepReported) err(i, `This ${kind} isn't closed.`);
          pushNode(nodes, { t: 'text', v: kind });
          for (const node of inner.nodes) pushNode(nodes, node);
        }
        i = inner.next;
        continue;
      }

      if (ch === '_') {
        let run = 1;
        while (i + run < end && s[i + run] === '_') run++;
        // Underscore emphasis in the CommonMark sense: left-flanking at a word boundary, with a
        // closer later on. Underscores inside words (snake_case) are plain text.
        const opens = i + run < end && !isWs(s[i + run]) && !isWordChar(s[i - 1]);
        if (opens && underscoreCloser(i + run, end)) err(i, MSG.underscore);
        pushNode(nodes, { t: 'text', v: s.slice(i, i + run) });
        i += run;
        continue;
      }

      if (ch === '~' && s[i + 1] === '~') {
        let run = 2;
        while (i + run < end && s[i + run] === '~') run++;
        if (i + run < end && !isWs(s[i + run])) {
          const close = nextOf('~~', i + run);
          if (close !== -1 && close + 2 <= end) {
            err(i, MSG.strike);
            pushNode(nodes, { t: 'text', v: s.slice(i, close + 2) });
            i = close + 2;
            continue;
          }
        }
        pushNode(nodes, { t: 'text', v: s.slice(i, i + run) });
        i += run;
        continue;
      }

      if (ch === '!' && s[i + 1] === '[') {
        err(i, MSG.image);
        const close = getPairs().square[i + 1] ?? -1;
        if (close !== -1 && close < end && s[close + 1] === '(') {
          const p = nextOf(')', close + 2);
          if (p !== -1 && p < end) {
            i = p + 1;
            continue;
          }
        }
        i += 1;
        continue;
      }

      if (ch === '[') {
        FIGURE_LIKE_AT.lastIndex = i;
        if (FIGURE_LIKE_AT.test(s)) {
          err(i, MSG.figure);
          const close = nextOf(']]', i);
          i = close === -1 || close >= end ? i + 2 : close + 2;
          continue;
        }
        const matched = getPairs().square[i] ?? -1;
        const close = matched !== -1 && matched < end ? matched : -1;
        if (close === -1 || s[close + 1] !== '(') {
          if (close > i + 1 && s[close + 1] === '[' && !/[\p{L}\p{N}_\])]/u.test(s[i - 1] ?? '')) {
            const second = getPairs().square[close + 1] ?? -1;
            const nested = s.indexOf('[', close + 2);
            if (second !== -1 && second < end && (nested === -1 || nested > second)) {
              err(i, MSG.refLink);
            }
          }
          pushNode(nodes, { t: 'text', v: '[' });
          i += 1;
          continue;
        }
        const matchedParen = getPairs().round[close + 1] ?? -1;
        const p = matchedParen !== -1 && matchedParen < end ? matchedParen : -1;
        if (p === -1) {
          err(i, MSG.linkOpen);
          pushNode(nodes, { t: 'text', v: '[' });
          i += 1;
          continue;
        }
        if (depth >= MAX_DEPTH) {
          tooDeep(i);
          pushNode(nodes, { t: 'text', v: '[' });
          i += 1;
          continue;
        }
        const href = s.slice(close + 2, p);
        const label = parse(i + 1, close, null, depth + 1).nodes;
        let ok = true;
        if (/\s/.test(href)) {
          err(i, MSG.linkSpace);
          ok = false;
        } else if (!href.startsWith('https://') || href.length === 'https://'.length) {
          err(i, MSG.linkScheme);
          ok = false;
        }
        if (label.length === 0) {
          err(i, MSG.linkEmpty);
          ok = false;
        }
        if (hasLink(label)) {
          err(i, MSG.linkNested);
          ok = false;
        }
        if (ok) nodes.push({ t: 'link', href, c: label });
        else for (const node of label) pushNode(nodes, node);
        i = p + 1;
        continue;
      }

      if (ch === '<') {
        AUTOLINK.lastIndex = i;
        const a = AUTOLINK.exec(s);
        if (a && i + a[0].length <= end) {
          err(i, MSG.autolink);
          i += a[0].length;
          continue;
        }
        HTML_TAG.lastIndex = i;
        const m = HTML_TAG.exec(s);
        if (m && i + m[0].length <= end) {
          if (!htmlReported) {
            htmlReported = true;
            err(i, MSG.html);
          }
          i += m[0].length;
          continue;
        }
      }

      pushNode(nodes, { t: 'text', v: ch ?? '' });
      i += 1;
    }
    return { nodes, next: end, closed: false };
  };

  return parse(0, n, null, 0).nodes;
}

function sortErrors(errors: MdError[]): MdError[] {
  return errors
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.line - b.e.line || a.e.column - b.e.column || a.i - b.i)
    .map(({ e }) => e);
}

function splitLines(src: string): SrcLine[] {
  return src.split(/\r?\n/).map((raw, idx) => {
    const lead = raw.length - raw.trimStart().length;
    let ind = 0;
    for (const c of raw.slice(0, lead)) ind += c === '\t' ? 4 : 1;
    return { text: raw.trim(), line: idx + 1, col: lead + 1, ind };
  });
}

const BLOCK_START =
  /^(?:[-*+]\s|\d+\.\s|#{1,6}(?:\s|$)|:::|```|~~~|\[\[\s*figure)/i;

/** Parses a short field: inline markup only. */
export function parseInline(src: string): { inline: MdInline[]; errors: MdError[] } {
  const errors: MdError[] = [];
  const lines = splitLines(src).filter((l) => l.text !== '');
  const blockish = new Set<string>();
  for (const l of lines) {
    if (BLOCK_START.test(l.text)) {
      errors.push({ line: l.line, column: l.col, message: MSG.inlineOnly });
      blockish.add(`${l.line}:${l.col}`);
    }
  }
  const inline = parseSource(makeSource(lines), errors);
  // A block line already got the "only inline" error; don't report the same spot twice.
  const kept = errors.filter(
    (e) => e.message === MSG.inlineOnly || !blockish.has(`${e.line}:${e.column}`),
  );
  return { inline, errors: sortErrors(kept) };
}

type ListState = { ordered: boolean; items: SrcLine[][]; blankSeen: boolean };
type CardState = {
  tone: 'card' | 'analogy';
  title: string | null;
  blocks: MdBlock[];
  nestedReported: boolean;
};

/** Parses a long field (a step body, an FAQ answer) into blocks. */
export function parseMarkdown(src: string): { blocks: MdBlock[]; errors: MdError[] } {
  const errors: MdError[] = [];
  const top: MdBlock[] = [];
  let card: CardState | null = null;
  // Every open ::: container, innermost last. 'real' is the card being built; 'ignored' is an
  // unknown or nested one, so its own ::: close isn't taken for a real card's close.
  const open: ('real' | 'ignored')[] = [];
  let run: 'table' | 'quote' | null = null;
  let indentedRun = false;
  let para: SrcLine[] = [];
  let list: ListState | null = null;
  let inFence = false;
  let cardLine = { line: 1, column: 1 };

  const out = (): MdBlock[] => (card ? card.blocks : top);
  const addError = (l: SrcLine, message: string, offset = 0) => {
    errors.push({ line: l.line, column: l.col + offset, message });
  };
  const inline = (lines: SrcLine[]): MdInline[] => parseSource(makeSource(lines), errors);

  const flushPara = () => {
    if (para.length > 0) out().push({ t: 'p', c: inline(para) });
    para = [];
  };
  const flushList = () => {
    if (list) out().push({ t: 'list', ordered: list.ordered, items: list.items.map(inline) });
    list = null;
  };
  const flush = () => {
    flushPara();
    flushList();
  };

  for (const l of splitLines(src)) {
    const t = l.text;

    if (inFence) {
      if (t.startsWith('```') || t.startsWith('~~~')) inFence = false;
      continue;
    }

    if (t === '') {
      flushPara();
      if (list) list.blankSeen = true;
      run = null;
      continue;
    }

    const prevRun = run;
    const wasIndented = indentedRun;
    run = null;
    indentedRun = false;

    if (t.startsWith('```') || t.startsWith('~~~')) {
      flush();
      addError(l, MSG.fence);
      inFence = true;
      continue;
    }

    if (t.startsWith(':::')) {
      flush();
      if (t === ':::') {
        const closed = open.pop();
        if (closed === undefined) addError(l, MSG.cardStray);
        else if (closed === 'real' && card) {
          top.push({ t: 'card', tone: card.tone, title: card.title, blocks: card.blocks });
          card = null;
        }
        continue;
      }
      const m = /^:::([A-Za-z][\w-]*)(?:\s+(.*))?$/.exec(t);
      const name = m ? m[1] : '';
      if (name !== 'card' && name !== 'analogy') {
        addError(l, MSG.cardUnknown);
        open.push('ignored'); // its closing ::: is not a stray
        continue;
      }
      if (card) {
        addError(l, MSG.cardNested);
        card.nestedReported = true;
        open.push('ignored');
        continue;
      }
      const rawTitle = (m?.[2] ?? '').trim();
      let title: string | null = null;
      if (name === 'analogy') {
        if (rawTitle !== '') addError(l, MSG.analogyTitle);
      } else if (rawTitle !== '') {
        title = rawTitle;
        const titleCol = l.col + t.indexOf(rawTitle, name.length + 3);
        const parsed = parseSource(
          makeSource([{ text: rawTitle, line: l.line, col: titleCol }]),
          errors,
        );
        if (parsed.some((n) => n.t !== 'text')) addError(l, MSG.cardTitle);
      }
      card = { tone: name, title, blocks: [], nestedReported: false };
      open.push('real');
      cardLine = { line: l.line, column: l.col };
      continue;
    }

    if (FIGURE_LIKE.test(t)) {
      flush();
      const m = FIGURE_LINE.exec(t);
      if (m) out().push({ t: 'figure', key: m[1] ?? null });
      else addError(l, MSG.figure);
      continue;
    }

    // Markdown outside the subset: one error per table or quote, at its first line.
    if (TABLE_ROW.test(t) || TABLE_SEPARATOR.test(t)) {
      flush();
      if (prevRun !== 'table') addError(l, MSG.table);
      run = 'table';
      continue;
    }
    if (t.startsWith('>')) {
      flush();
      if (prevRun !== 'quote') addError(l, MSG.quote);
      run = 'quote';
      continue;
    }
    if (HORIZONTAL_RULE.test(t)) {
      flush();
      addError(l, MSG.rule);
      continue;
    }
    if (REF_DEF.test(t)) {
      flush();
      addError(l, MSG.refDef);
      continue;
    }

    const heading = /^(#{1,6})(?:\s+(.*))?$/.exec(t);
    if (heading) {
      flush();
      const level = (heading[1] ?? '').length;
      const content = (heading[2] ?? '').trim();
      if (level === 1) addError(l, MSG.h1);
      else if (level > 3) addError(l, MSG.hDeep);
      else if (content === '') addError(l, MSG.hEmpty);
      else {
        const col = l.col + t.indexOf(content, level);
        const closing = headingClose(content);
        let text = content;
        if (closing) {
          errors.push({ line: l.line, column: col + closing.hashes, message: MSG.headingClose });
          text = content.slice(0, closing.blank);
        }
        out().push({
          t: 'h',
          level: level === 2 ? 2 : 3,
          c: inline([{ text, line: l.line, col }]),
        });
      }
      continue;
    }

    const bullet = /^([-*+])\s+(\S.*)$/.exec(t);
    const ordered = /^(\d+)\.\s+(\S.*)$/.exec(t);
    // An ordered list can interrupt a paragraph only when it starts at 1.
    const marker = bullet ?? (ordered && (para.length === 0 || ordered[1] === '1') ? ordered : null);
    if (marker) {
      flushPara();
      const isOrdered = !bullet;
      const body = marker[2] ?? '';
      if (bullet && bullet[1] !== '-') addError(l, MSG.bullet);
      if (list && l.col > 1 && !list.blankSeen) addError(l, MSG.listNested);
      if (TASK_ITEM.test(body)) addError(l, MSG.task, t.length - body.length);
      if (list && list.ordered !== isOrdered) flushList();
      if (!list) list = { ordered: isOrdered, items: [], blankSeen: false };
      list.blankSeen = false;
      list.items.push([{ text: body, line: l.line, col: l.col + t.length - body.length }]);
      continue;
    }

    // Four spaces make indented code, unless the line continues a list item, a paragraph, or a card.
    if (!card && !list && para.length === 0 && (l.ind ?? 0) >= 4) {
      if (!wasIndented) addError(l, MSG.indentedCode);
      indentedRun = true;
      continue;
    }

    if (list) {
      if (l.col > 1 && !list.blankSeen) {
        // Indented continuation of the last item.
        list.items[list.items.length - 1]?.push(l);
        continue;
      }
      flushList();
    }
    para.push(l);
  }

  flush();
  if (card) {
    if (!card.nestedReported) errors.push({ ...cardLine, message: MSG.cardOpen });
    top.push({ t: 'card', tone: card.tone, title: card.title, blocks: card.blocks });
  }
  return { blocks: top, errors: sortErrors(errors) };
}
