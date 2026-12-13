// The body markdown subset: paragraphs, ## and ### headings, **bold**, *italic*,
// `code`, - and 1. lists, https links, :::card / :::analogy containers (one level),
// and figure lines. Pure and dependency free: Node loads this file with type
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

/** 1-based line and column inside the source string that was parsed. */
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
} as const;

// A line of source text with where it sits in the original string.
type SrcLine = { text: string; line: number; col: number };

// Lines joined with a single space, with a map from joined index back to line/column.
type Source = { text: string; segs: { start: number; line: number; col: number }[] };

const FIGURE_LINE = /^\[\[figure(?::([A-Za-z0-9][A-Za-z0-9_-]*))?\]\]$/;
const AUTOLINK = /<[A-Za-z][A-Za-z0-9+.-]*:[^\s<>]*>/y;
const HTML_TAG = /<\/?[A-Za-z][A-Za-z0-9-]*(?:\s[^<>]*)?\/?>|<!--/y;

function isWs(ch: string | undefined): boolean {
  return ch === undefined || ch === '' || /\s/.test(ch);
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
  let seg = src.segs[0];
  for (const s of src.segs) {
    if (s.start <= index) seg = s;
    else break;
  }
  return { line: seg ? seg.line : 1, column: (seg ? seg.col : 1) + index - (seg ? seg.start : 0) };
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
  let htmlReported = false;

  const err = (index: number, message: string) => {
    errors.push({ ...posAt(src, index), message });
  };

  // Matching ] for the [ at `open`, within [open, end). Returns -1 when there is none.
  const findClose = (open: number, end: number): number => {
    let depth = 0;
    for (let k = open; k < end; k++) {
      if (s[k] === '[') depth++;
      else if (s[k] === ']' && --depth === 0) return k;
    }
    return -1;
  };

  // Parses s[start, end). `stop` is the emphasis delimiter that closes this span, if any.
  const parse = (start: number, end: number, stop: '**' | '*' | null): Span => {
    const nodes: MdInline[] = [];
    let i = start;
    while (i < end) {
      const ch = s[i];

      if (ch === '`') {
        let n = 1;
        while (i + n < end && s[i + n] === '`') n++;
        let k = i + n;
        let found = -1;
        while (k < end) {
          if (s[k] === '`') {
            let m = 1;
            while (k + m < end && s[k + m] === '`') m++;
            if (m === n) {
              found = k;
              break;
            }
            k += m;
          } else k++;
        }
        if (found === -1) {
          err(i, "This ` isn't closed.");
          pushNode(nodes, { t: 'text', v: s.slice(i, i + n) });
          i += n;
        } else {
          nodes.push({ t: 'code', v: s.slice(i + n, found) });
          i = found + n;
        }
        continue;
      }

      if (ch === '*') {
        let n = 1;
        while (i + n < end && s[i + n] === '*') n++;
        const canClose = i > start && !isWs(s[i - 1]);
        const canOpen = i + n < end && !isWs(s[i + n]);
        if (stop === '**' && n >= 2 && canClose) return { nodes, next: i + 2, closed: true };
        if (stop === '*' && canClose && (n === 1 || !canOpen)) {
          return { nodes, next: i + 1, closed: true };
        }
        if (!canOpen) {
          pushNode(nodes, { t: 'text', v: s.slice(i, i + n) });
          i += n;
          continue;
        }
        const kind = n >= 2 ? '**' : '*';
        const inner = parse(i + kind.length, end, kind);
        if (inner.closed) {
          nodes.push({ t: kind === '**' ? 'strong' : 'em', c: inner.nodes });
        } else {
          err(i, `This ${kind} isn't closed.`);
          pushNode(nodes, { t: 'text', v: kind });
          for (const node of inner.nodes) pushNode(nodes, node);
        }
        i = inner.next;
        continue;
      }

      if (ch === '!' && s[i + 1] === '[') {
        err(i, MSG.image);
        const close = findClose(i + 1, end);
        if (close !== -1 && s[close + 1] === '(') {
          const p = s.indexOf(')', close + 2);
          if (p !== -1 && p < end) {
            i = p + 1;
            continue;
          }
        }
        i += 1;
        continue;
      }

      if (ch === '[') {
        if (s.startsWith('[[figure', i)) {
          err(i, MSG.figure);
          const close = s.indexOf(']]', i);
          i = close === -1 || close >= end ? i + 2 : close + 2;
          continue;
        }
        const close = findClose(i, end);
        if (close === -1 || s[close + 1] !== '(') {
          pushNode(nodes, { t: 'text', v: '[' });
          i += 1;
          continue;
        }
        let depth = 0;
        let p = -1;
        for (let k = close + 1; k < end; k++) {
          if (s[k] === '(') depth++;
          else if (s[k] === ')' && --depth === 0) {
            p = k;
            break;
          }
        }
        if (p === -1) {
          err(i, MSG.linkOpen);
          pushNode(nodes, { t: 'text', v: '[' });
          i += 1;
          continue;
        }
        const href = s.slice(close + 2, p);
        const label = parse(i + 1, close, null).nodes;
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

  return parse(0, s.length, null).nodes;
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
    return { text: raw.trim(), line: idx + 1, col: lead + 1 };
  });
}

const BLOCK_START =
  /^(?:[-*+]\s|\d+\.\s|#{1,6}(?:\s|$)|:::|```|~~~|\[\[figure)/;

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
  // A figure line already got the "only inline" error; don't report it twice.
  const kept = errors.filter(
    (e) => !(e.message === MSG.figure && blockish.has(`${e.line}:${e.column}`)),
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
  let ignoredDepth = 0;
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
      continue;
    }

    if (t.startsWith('```') || t.startsWith('~~~')) {
      flush();
      addError(l, MSG.fence);
      inFence = true;
      continue;
    }

    if (t.startsWith(':::')) {
      flush();
      if (t === ':::') {
        if (ignoredDepth > 0) ignoredDepth--;
        else if (!card) addError(l, MSG.cardStray);
        else {
          top.push({ t: 'card', tone: card.tone, title: card.title, blocks: card.blocks });
          card = null;
        }
        continue;
      }
      const m = /^:::([A-Za-z][\w-]*)(?:\s+(.*))?$/.exec(t);
      const name = m ? m[1] : '';
      if (name !== 'card' && name !== 'analogy') {
        addError(l, MSG.cardUnknown);
        ignoredDepth++; // its closing ::: is not a stray
        continue;
      }
      if (card) {
        addError(l, MSG.cardNested);
        card.nestedReported = true;
        ignoredDepth++;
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
      cardLine = { line: l.line, column: l.col };
      continue;
    }

    if (t.startsWith('[[figure')) {
      flush();
      const m = FIGURE_LINE.exec(t);
      if (m) out().push({ t: 'figure', key: m[1] ?? null });
      else addError(l, MSG.figure);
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
        out().push({
          t: 'h',
          level: level === 2 ? 2 : 3,
          c: inline([{ text: content, line: l.line, col }]),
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
      if (list && list.ordered !== isOrdered) flushList();
      if (!list) list = { ordered: isOrdered, items: [], blankSeen: false };
      list.blankSeen = false;
      list.items.push([{ text: body, line: l.line, col: l.col + t.length - body.length }]);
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
