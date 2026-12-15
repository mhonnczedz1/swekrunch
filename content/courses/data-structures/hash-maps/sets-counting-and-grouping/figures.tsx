// Figures for "Sets, counting, and grouping". Flat, built only from the design-system figure primitives.
// Every piece of text goes through Label (12.5 units or larger); colors come from the tones.
import { z } from 'zod';
import { Arrow, Box, Figure, Label, Line } from '@/ui';
import { defineFigures } from '@/content/figures';

const W = 360;
const ROW = 26; // height of a word or key box
const LABEL_DY = 18; // baseline offset that centers an sm label in a ROW box

const Words = z.array(z.string());
const Pairs = z.array(z.tuple([z.string(), z.number()]));
const Groups = z.array(z.tuple([z.number(), z.array(z.string())]));

/** Group words by length, in first-seen order of the length (what `groupByLength` returns). */
function groupByLength(words: readonly string[]): [number, string[]][] {
  const groups = new Map<number, string[]>();
  for (const word of words) {
    const list = groups.get(word.length) ?? [];
    list.push(word);
    groups.set(word.length, list);
  }
  return [...groups.entries()];
}

/** A row of word boxes, evenly sized to fit between x and x + width. */
function Strip({
  words,
  x,
  y,
  width,
  hot,
  tone = 'ink',
}: {
  words: readonly string[];
  x: number;
  y: number;
  width: number;
  hot?: number;
  tone?: 'ink' | 'muted';
}) {
  const gap = 6;
  const bw = Math.min(56, (width - gap * (words.length - 1)) / Math.max(words.length, 1));
  return (
    <g>
      {words.map((word, i) => {
        const bx = x + i * (bw + gap);
        const isHot = hot === i;
        return (
          <g key={i}>
            <Box x={bx} y={y} w={bw} h={ROW} tone={isHot ? 'accent' : tone} fill={isHot ? 'soft' : 'card'} strokeWidth={isHot ? 2.2 : 1.5} />
            <Label x={bx + bw / 2} y={y + LABEL_DY} weight={600}>{word}</Label>
          </g>
        );
      })}
    </g>
  );
}

/** Key boxes with a bar as long as the count, then the count. */
function TallyRows({ counts, y }: { counts: readonly (readonly [string, number])[]; y: number }) {
  const max = Math.max(1, ...counts.map(([, n]) => n));
  const unit = Math.min(36, 190 / max);
  return (
    <g>
      {counts.map(([key, n], i) => {
        const ry = y + i * (ROW + 6);
        return (
          <g key={key}>
            <Box x={8} y={ry} w={100} h={ROW} />
            <Label x={58} y={ry + LABEL_DY} weight={600}>{key}</Label>
            <Box x={116} y={ry} w={unit * n} h={ROW} tone="accent" fill="soft" />
            <Label x={116 + unit * n + 8} y={ry + LABEL_DY} anchor="start" weight={600}>{n}</Label>
          </g>
        );
      })}
    </g>
  );
}

/** One row per length: the length, an arrow, then the words in arrival order. */
function GroupRows({
  groups,
  y,
  hotWord,
}: {
  groups: readonly (readonly [number, readonly string[]])[];
  y: number;
  /** The word to highlight, as [length, position in that group]. */
  hotWord?: [number, number];
}) {
  const biggest = Math.max(1, ...groups.map(([, ws]) => ws.length));
  const gap = 6;
  const start = 76;
  const bw = Math.min(56, (W - 8 - start - gap * (biggest - 1)) / biggest);
  return (
    <g>
      <Label x={30} y={y - 8} tone="muted">length</Label>
      <Label x={start} y={y - 8} tone="muted" anchor="start">words</Label>
      {groups.map(([len, ws], i) => {
        const ry = y + i * (ROW + 8);
        const rowHot = hotWord?.[0] === len;
        return (
          <g key={len}>
            <Box x={8} y={ry} w={44} h={ROW} tone={rowHot ? 'accent' : 'ink'} fill="soft" strokeWidth={rowHot ? 2.2 : 1.5} />
            <Label x={30} y={ry + LABEL_DY} weight={600}>{len}</Label>
            <Arrow from={[54, ry + ROW / 2]} to={[start - 4, ry + ROW / 2]} tone={rowHot ? 'accent' : 'ink'} />
            {ws.map((w, j) => {
              const bx = start + j * (bw + gap);
              const isHot = rowHot && hotWord?.[1] === j;
              return (
                <g key={j}>
                  <Box x={bx} y={ry} w={bw} h={ROW} tone={isHot ? 'accent' : 'ink'} fill={isHot ? 'soft' : 'card'} strokeWidth={isHot ? 2.2 : 1.5} />
                  <Label x={bx + bw / 2} y={ry + LABEL_DY} weight={600}>{w}</Label>
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}

// ---------------------------------------------------------------------------
// The three bins: the same bolt sizes, kept three ways
// ---------------------------------------------------------------------------

const BOLTS = ['M6', 'M8', 'M10'] as const;
const GLYPH_W = 92;
const GLYPH_H = 3 * 22 + 2 * 4;

/** A set holds the keys, a map of counts holds key and number, a map of lists holds key and items. */
function Glyph({ kind, x, y }: { kind: 'set' | 'counts' | 'lists'; x: number; y: number }) {
  const lists = [3, 1, 2];
  return (
    <g>
      {BOLTS.map((key, i) => {
        const ry = y + i * 26;
        if (kind === 'set') {
          return (
            <g key={key}>
              <Box x={x} y={ry} w={GLYPH_W} h={22} />
              <Label x={x + GLYPH_W / 2} y={ry + 16} weight={600}>{key}</Label>
            </g>
          );
        }
        if (kind === 'counts') {
          return (
            <g key={key}>
              <Box x={x} y={ry} w={56} h={22} />
              <Label x={x + 28} y={ry + 16} weight={600}>{key}</Label>
              <Box x={x + 60} y={ry} w={32} h={22} tone="accent" fill="soft" />
              <Label x={x + 76} y={ry + 16} weight={600}>{String(lists[i])}</Label>
            </g>
          );
        }
        return (
          <g key={key}>
            <Box x={x} y={ry} w={38} h={22} />
            <Label x={x + 19} y={ry + 16} weight={600}>{key}</Label>
            {Array.from({ length: lists[i] ?? 0 }, (_, j) => (
              <Box key={j} x={x + 44 + j * 16} y={ry + 4} w={14} h={14} tone="accent" fill="soft" />
            ))}
          </g>
        );
      })}
    </g>
  );
}

const noProps = z.object({});

function Bins({ alt, caption, number }: { alt: string; caption: string; number?: number }) {
  const bins: { kind: 'set' | 'counts' | 'lists'; ask: string[]; name: string }[] = [
    { kind: 'set', ask: ['seen it?'], name: 'set' },
    { kind: 'counts', ask: ['how many?'], name: 'map of counts' },
    { kind: 'lists', ask: ['which go', 'together?'], name: 'map of lists' },
  ];
  return (
    <Figure width={W} height={176} alt={alt} caption={caption} number={number}>
      {bins.map((bin, i) => {
        const bx = i * 126;
        const cx = bx + 54;
        return (
          <g key={bin.kind}>
            {bin.ask.map((line, j) => (
              <Label key={line} x={cx} y={(bin.ask.length === 1 ? 32 : 16) + j * 16} weight={600}>{line}</Label>
            ))}
            <Box x={bx} y={44} w={108} h={GLYPH_H + 24} fill="soft" dashed />
            <Glyph kind={bin.kind} x={bx + 8} y={56} />
            <Label x={cx} y={168} tone="muted">{bin.name}</Label>
          </g>
        );
      })}
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// A set is the keys of a map
// ---------------------------------------------------------------------------

const MAP_ROWS: [string, number][] = [
  ['oak', 3],
  ['elm', 1],
  ['ash', 1],
];

function SetVsMap({ alt, caption, number }: { alt: string; caption: string; number?: number }) {
  return (
    <Figure width={W} height={170} alt={alt} caption={caption} number={number}>
      <Label x={86} y={18} weight={600}>map</Label>
      <Label x={274} y={18} weight={600}>set</Label>
      {MAP_ROWS.map(([key, n], i) => {
        const ry = 30 + i * 34;
        return (
          <g key={key}>
            <Box x={10} y={ry} w={84} h={ROW + 2} />
            <Label x={52} y={ry + 19} weight={600}>{key}</Label>
            <Box x={98} y={ry} w={56} h={ROW + 2} tone="accent" fill="soft" />
            <Label x={126} y={ry + 19} weight={600}>{String(n)}</Label>
            <Box x={226} y={ry} w={84} h={ROW + 2} />
            <Label x={268} y={ry + 19} weight={600}>{key}</Label>
            <Box x={314} y={ry} w={40} h={ROW + 2} tone="muted" fill="none" dashed />
          </g>
        );
      })}
      <Arrow from={[168, 78]} to={[216, 78]} />
      <Label x={86} y={158} tone="muted">keys and values</Label>
      <Label x={274} y={158} tone="muted">keys only</Label>
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// Counting
// ---------------------------------------------------------------------------

function TallyTable({
  words,
  counts,
  alt,
  caption,
  number,
}: {
  words: string[];
  counts: [string, number][];
  alt: string;
  caption: string;
  number?: number;
}) {
  const height = 112 + counts.length * (ROW + 6);
  return (
    <Figure width={W} height={height} alt={alt} caption={caption} number={number}>
      <Label x={8} y={14} anchor="start" tone="muted">words in</Label>
      <Strip words={words} x={8} y={22} width={W - 16} />
      <Arrow from={[W / 2, 52]} to={[W / 2, 80]} />
      <Label x={8} y={98} anchor="start" tone="muted">tally</Label>
      <TallyRows counts={counts} y={106} />
    </Figure>
  );
}

function WordList({ words, alt, caption, number }: { words: string[]; alt: string; caption: string; number?: number }) {
  return (
    <Figure width={W} height={62} alt={alt} caption={caption} number={number}>
      <Label x={8} y={14} anchor="start" tone="muted">words</Label>
      <Strip words={words} x={8} y={24} width={W - 16} />
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// Grouping
// ---------------------------------------------------------------------------

function GroupRowsFigure({
  words,
  hot,
  alt,
  caption,
  number,
}: {
  words: string[];
  hot?: number;
  alt: string;
  caption: string;
  number?: number;
}) {
  const groups = groupByLength(words);
  const hotWord = hot === undefined || words[hot] === undefined ? undefined : hotPosition(words, hot);
  const rows = Math.max(groups.length, 3);
  return (
    <Figure width={W} height={30 + rows * (ROW + 8)} alt={alt} caption={caption} number={number}>
      <GroupRows groups={groups} y={30} hotWord={hotWord} />
    </Figure>
  );
}

/** Where words[hot] sits: its length, and its place among the words of that length so far. */
function hotPosition(words: readonly string[], hot: number): [number, number] {
  const word = words[hot] as string;
  return [word.length, words.slice(0, hot).filter((w) => w.length === word.length).length];
}

// ---------------------------------------------------------------------------
// Order
// ---------------------------------------------------------------------------

const ADDED = ['oak', 'elm', 'ash'];
const RUN_ONE = ['ash', 'oak', 'elm'];
const RUN_TWO = ['elm', 'ash', 'oak'];

function OrderRuns({ show, alt, caption, number }: { show: 'all' | 'neutral'; alt: string; caption: string; number?: number }) {
  const rows: { label: string; keys: string[]; tone: 'ink' | 'muted' | 'accent' }[] =
    show === 'all'
      ? [
          { label: 'added', keys: ADDED, tone: 'muted' },
          { label: 'Python', keys: ADDED, tone: 'ink' },
          { label: 'JavaScript', keys: ADDED, tone: 'ink' },
          { label: 'Go, run 1', keys: RUN_ONE, tone: 'accent' },
          { label: 'Go, run 2', keys: RUN_TWO, tone: 'accent' },
        ]
      : [
          { label: 'added', keys: ADDED, tone: 'muted' },
          { label: 'run 1', keys: RUN_ONE, tone: 'ink' },
          { label: 'run 2', keys: RUN_TWO, tone: 'ink' },
        ];
  const step = ROW + 10;
  return (
    <Figure width={W} height={rows.length * step + 4} alt={alt} caption={caption} number={number}>
      {rows.map((row, i) => {
        const ry = 2 + i * step;
        const hot = row.tone === 'accent';
        return (
          <g key={row.label}>
            <Label x={8} y={ry + LABEL_DY} anchor="start" tone={row.tone === 'muted' ? 'muted' : 'ink'}>{row.label}</Label>
            {row.keys.map((key, j) => (
              <g key={key}>
                <Box x={104 + j * 62} y={ry} w={56} h={ROW} tone={row.tone} fill={hot ? 'soft' : 'card'} dashed={row.tone === 'muted'} />
                <Label x={132 + j * 62} y={ry + LABEL_DY} weight={600} tone={row.tone === 'muted' ? 'muted' : 'ink'}>{key}</Label>
              </g>
            ))}
            {row.tone !== 'muted' ? <Arrow from={[296, ry + ROW / 2]} to={[346, ry + ROW / 2]} tone={hot ? 'accent' : 'ink'} /> : null}
          </g>
        );
      })}
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// Trace of the two example functions
// ---------------------------------------------------------------------------

function Trace({
  words,
  counts,
  groupWords,
  groups,
  alt,
  caption,
  number,
}: {
  words: string[];
  counts: [string, number][];
  groupWords: string[];
  groups: [number, string[]][];
  alt: string;
  caption: string;
  number?: number;
}) {
  const tallyEnd = 90 + counts.length * (ROW + 6);
  const groupTop = tallyEnd + 22;
  const height = groupTop + 96 + groups.length * (ROW + 8);
  return (
    <Figure width={W} height={height} alt={alt} caption={caption} number={number}>
      <Label x={8} y={14} anchor="start" weight={600}>tally</Label>
      <Strip words={words} x={8} y={22} width={W - 16} />
      <Arrow from={[W / 2, 52]} to={[W / 2, 80]} />
      <TallyRows counts={counts} y={90} />
      <Line from={[8, tallyEnd + 4]} to={[W - 8, tallyEnd + 4]} tone="muted" dash="3 3" />
      <Label x={8} y={groupTop + 6} anchor="start" weight={600}>group by length</Label>
      <Strip words={groupWords} x={8} y={groupTop + 14} width={W - 16} />
      <Arrow from={[W / 2, groupTop + 44]} to={[W / 2, groupTop + 72]} />
      <GroupRows groups={groups} y={groupTop + 96} />
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// Point keys: the question, with the key left open
// ---------------------------------------------------------------------------

function PointKeys({ alt, caption, number }: { alt: string; caption: string; number?: number }) {
  const moves: [string, string][] = [
    ['x 2', 'y 3'],
    ['x 5', 'y 1'],
    ['x 2', 'y 3'],
  ];
  const counts: number[] = [2, 1];
  return (
    <Figure width={W} height={190} alt={alt} caption={caption} number={number}>
      <Label x={8} y={14} anchor="start" tone="muted">positions reported</Label>
      {moves.map(([x, y], i) => {
        const bx = 8 + i * 118;
        return (
          <g key={i}>
            <Box x={bx} y={24} w={52} h={ROW} />
            <Label x={bx + 26} y={24 + LABEL_DY} weight={600}>{x}</Label>
            <Box x={bx + 56} y={24} w={52} h={ROW} />
            <Label x={bx + 82} y={24 + LABEL_DY} weight={600}>{y}</Label>
            <Arrow from={[bx + 54, 54]} to={[bx + 54, 92]} />
          </g>
        );
      })}
      <Label x={8} y={110} anchor="start" tone="muted">counts</Label>
      {counts.map((n, i) => {
        const ry = 118 + i * (ROW + 10);
        return (
          <g key={i}>
            <Box x={8} y={ry} w={100} h={ROW} tone="accent" fill="soft" dashed />
            <Label x={58} y={ry + LABEL_DY} weight={600}>?</Label>
            <Arrow from={[112, ry + ROW / 2]} to={[146, ry + ROW / 2]} />
            <Box x={150} y={ry} w={44} h={ROW} />
            <Label x={172} y={ry + LABEL_DY} weight={600}>{String(n)}</Label>
          </g>
        );
      })}
      <Label x={W - 8} y={150} anchor="end" tone="muted">what is the key?</Label>
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// The rule: the question picks the bin
// ---------------------------------------------------------------------------

function SeenSet({ alt, caption, number }: { alt: string; caption: string; number?: number }) {
  const rows: { ask: string[]; name: string[]; kind: 'set' | 'counts' | 'lists' }[] = [
    { ask: ['seen it?'], name: ['set'], kind: 'set' },
    { ask: ['how many?'], name: ['map of', 'counts'], kind: 'counts' },
    { ask: ['which go', 'together?'], name: ['map of', 'lists'], kind: 'lists' },
  ];
  const step = GLYPH_H + 22;
  return (
    <Figure width={W} height={rows.length * step - 4} alt={alt} caption={caption} number={number}>
      {rows.map((row, i) => {
        const ry = i * step;
        const mid = ry + GLYPH_H / 2 + 4;
        return (
          <g key={row.kind}>
            <Box x={8} y={ry + 8} w={108} h={GLYPH_H - 8} fill="soft" tone="accent" />
            {row.ask.map((line, j) => (
              <Label key={line} x={62} y={mid + 4 + (j - (row.ask.length - 1) / 2) * 16} weight={600}>{line}</Label>
            ))}
            <Arrow from={[120, mid]} to={[162, mid]} tone="accent" />
            <Box x={166} y={ry} w={186} h={GLYPH_H + 8} />
            {row.name.map((line, j) => (
              <Label key={line} x={176} y={mid + 4 + (j - (row.name.length - 1) / 2) * 16} anchor="start" weight={600}>{line}</Label>
            ))}
            <Glyph kind={row.kind} x={252} y={ry + 4} />
          </g>
        );
      })}
    </Figure>
  );
}

// ---------------------------------------------------------------------------

type Shared = { alt: string; caption: string; number?: number };

export default defineFigures({
  bins: { props: noProps, Component: (p: Shared) => <Bins {...p} /> },
  setVsMap: { props: noProps, Component: (p: Shared) => <SetVsMap {...p} /> },
  tallyTable: {
    props: z.object({ words: Words, counts: Pairs }),
    Component: TallyTable,
  },
  wordList: { props: z.object({ words: Words }), Component: WordList },
  groupRows: {
    props: z.object({ words: Words, hot: z.number().int().min(0).optional() }),
    Component: GroupRowsFigure,
  },
  orderRuns: { props: z.object({ show: z.enum(['all', 'neutral']) }), Component: OrderRuns },
  trace: {
    props: z.object({ words: Words, counts: Pairs, groupWords: Words, groups: Groups }),
    Component: Trace,
  },
  pointKeys: { props: noProps, Component: (p: Shared) => <PointKeys {...p} /> },
  seenSet: { props: noProps, Component: (p: Shared) => <SeenSet {...p} /> },
});

