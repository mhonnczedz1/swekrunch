// Figures for "How hashing works". Flat, on the design-system primitives only; the Lessons player moves
// between frames, so nothing here animates. Every number matches lesson.yaml and the example code
// (hashKey("a") 97, "ab" 3105, "ba" 3135; bucketOf("ab", 8) 1, ("ba", 8) 7).
import { z } from 'zod';
import { defineFigures } from '@/content/figures.ts';
import { Arrow, Box, Buckets, Figure, Label, Line } from '@/ui';

const W = 360;
const GAP = 6;

/** Geometry of a row of `count` bucket squares, centered in the 360-unit frame. */
function row(count: number) {
  const size = Math.min(36, Math.floor((344 - (count - 1) * GAP) / count));
  const x = (W - (count * size + (count - 1) * GAP)) / 2;
  return { size, x, cx: (i: number) => x + i * (size + GAP) + size / 2 };
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const keyText = (key: string) => `"${key}"`;

// ---------------------------------------------------------------------------
// 1. drawers: a rule turns each part name into a drawer number
// ---------------------------------------------------------------------------
const drawersProps = z.object({ parts: z.array(z.tuple([z.string(), z.number().int().min(0)])).min(1) });

function Drawers({ parts, alt, caption, number }: z.infer<typeof drawersProps> & { alt: string; caption: string; number?: number }) {
  const count = Math.max(...parts.map((p) => p[1])) + 1;
  const g = row(count);
  const hot = parts.map((p) => p[1]);
  return (
    <Figure width={W} height={186} alt={alt} caption={caption} number={number}>
      {parts.map(([name, drawer]) => (
        <g key={name}>
          <Box x={g.cx(drawer) - 32} y={8} w={64} h={28} />
          <Label x={g.cx(drawer)} y={27} weight={600}>{name}</Label>
          <Arrow from={[g.cx(drawer), 36]} to={[g.cx(drawer), 54]} />
          <Arrow from={[g.cx(drawer), 84]} to={[g.cx(drawer), 108]} tone="accent" />
        </g>
      ))}
      <Box x={8} y={56} w={344} h={28} tone="accent" fill="soft" dashed />
      <Label x={180} y={74} tone="accent" weight={600}>fixed rule: name to number</Label>
      <Buckets x={g.x} y={130} count={count} size={g.size} gap={GAP} hot={hot} />
      <Label x={180} y={182} tone="muted">numbered drawers</Label>
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 2. hashSteps: h = h * 31 + code, one character at a time
// ---------------------------------------------------------------------------
const hashStepsProps = z.object({
  word: z.string(),
  steps: z.array(z.tuple([z.string(), z.number().int(), z.number().int()])).min(1),
});

function HashSteps({ word: hashed, steps, alt, caption, number }: z.infer<typeof hashStepsProps> & { alt: string; caption: string; number?: number }) {
  const rowY = (i: number) => 38 + i * 52;
  const height = rowY(steps.length) + 4;
  return (
    <Figure width={W} height={height} alt={alt} caption={caption} number={number}>
      <Label x={12} y={20} anchor="start" tone="muted">{`key ${keyText(hashed)}, start with h = 0`}</Label>
      {steps.map(([ch, code, h], i) => {
        const prev = i === 0 ? 0 : (steps[i - 1] as [string, number, number])[2];
        const last = i === steps.length - 1;
        const y = rowY(i);
        return (
          <g key={i}>
            <Box x={12} y={y} w={36} h={34} fill={last ? 'soft' : 'card'} tone={last ? 'accent' : 'ink'} />
            <Label x={30} y={y + 22} weight={600}>{ch}</Label>
            <Label x={62} y={y + 22} anchor="start">{`${prev} × 31 + ${code}`}</Label>
            <Arrow from={[170, y + 17]} to={[222, y + 17]} tone={last ? 'accent' : 'ink'} />
            <Box x={226} y={y} w={122} h={34} fill={last ? 'soft' : 'card'} tone={last ? 'accent' : 'ink'} />
            <Label x={287} y={y + 22} weight={600} tone={last ? 'accent' : 'ink'}>{`h = ${h}`}</Label>
          </g>
        );
      })}
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 3. bucketRow: keys landing in buckets (one frame per key)
// ---------------------------------------------------------------------------
const bucketRowProps = z.object({
  size: z.number().int().min(1).default(8),
  placed: z.array(z.tuple([z.string(), z.number().int(), z.number().int()])).default([]),
  hot: z.number().int().optional(),
});

function BucketRow({ size, placed, hot, alt, caption, number }: z.infer<typeof bucketRowProps> & { alt: string; caption: string; number?: number }) {
  const g = row(size);
  const items: Record<number, string[]> = {};
  for (const [key, , bucket] of placed) items[bucket] = [...(items[bucket] ?? []), key];
  const newest = [...placed].reverse().find((p) => p[2] === hot);
  return (
    <Figure width={W} height={132} alt={alt} caption={caption} number={number}>
      {newest ? (
        <g>
          <Label x={180} y={20} weight={600}>{`${newest[0]}: ${newest[1]} mod ${size} = ${newest[2]}`}</Label>
          <Arrow from={[g.cx(newest[2]), 28]} to={[g.cx(newest[2]), 40]} tone="accent" />
        </g>
      ) : (
        <Label x={180} y={20} tone="muted">{`${size} empty buckets`}</Label>
      )}
      <Buckets x={g.x} y={62} count={size} size={g.size} gap={GAP} hot={hot === undefined ? [] : [hot]} items={items} />
      <Label x={180} y={122} tone="muted">{`bucket = hash mod ${size}`}</Label>
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 4. modCheck: a hash and a table size, with the bucket left open
// ---------------------------------------------------------------------------
const modCheckProps = z.object({ hash: z.number().int(), buckets: z.number().int().min(1) });

function ModCheck({ hash, buckets, alt, caption, number }: z.infer<typeof modCheckProps> & { alt: string; caption: string; number?: number }) {
  const g = row(buckets);
  return (
    <Figure width={W} height={206} alt={alt} caption={caption} number={number}>
      <Box x={110} y={8} w={140} h={30} fill="soft" />
      <Label x={180} y={28} weight={600}>{`hash ${hash}`}</Label>
      <Arrow from={[180, 38]} to={[180, 56]} />
      <Box x={130} y={58} w={100} h={30} dashed />
      <Label x={180} y={78}>{`mod ${buckets}`}</Label>
      <Arrow from={[180, 88]} to={[180, 106]} />
      <Buckets x={g.x} y={130} count={buckets} size={g.size} gap={GAP} />
      <Label x={180} y={196} tone="accent" weight={600}>which bucket?</Label>
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 5. spread: the same keys spread out and piled up, as stacks per bucket
// ---------------------------------------------------------------------------
const spreadProps = z.object({
  buckets: z.number().int().min(1).default(8),
  even: z.array(z.number().int().min(0)),
  piled: z.array(z.number().int().min(0)),
});

function Stacks({ title, counts, top, tone, max }: { title: string; counts: number[]; top: number; tone: 'ink' | 'bad'; max: number }) {
  const colW = 336 / counts.length;
  const base = top + 10 + max * 13;
  return (
    <g>
      <Label x={12} y={top} anchor="start" weight={600} tone={tone}>{title}</Label>
      {counts.map((c, i) => {
        const cx = 12 + colW * i + colW / 2;
        return (
          <g key={i}>
            {Array.from({ length: c }, (_, j) => (
              <Box key={j} x={cx - 14} y={base - (j + 1) * 13 + 1} w={28} h={11} rx={2} tone={tone} fill={tone === 'bad' ? 'soft' : 'card'} />
            ))}
            <Label x={cx} y={base + 17} tone="muted">{i}</Label>
          </g>
        );
      })}
      <Line from={[8, base + 2]} to={[352, base + 2]} tone="muted" strokeWidth={1} />
    </g>
  );
}

function Spread({ even, piled, alt, caption, number }: z.infer<typeof spreadProps> & { alt: string; caption: string; number?: number }) {
  const max = Math.max(...even, ...piled, 1);
  const panel = 10 + max * 13 + 38;
  return (
    <Figure width={W} height={20 + panel * 2 + 4} alt={alt} caption={caption} number={number}>
      <Stacks title="spread out" counts={even} top={16} tone="ink" max={max} />
      <Stacks title="piled up" counts={piled} top={16 + panel} tone="bad" max={max} />
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 6. keyRow: names waiting for a rule and a bucket
// ---------------------------------------------------------------------------
const keyRowProps = z.object({ keys: z.array(z.string()).min(1) });

function KeyRow({ keys, alt, caption, number }: z.infer<typeof keyRowProps> & { alt: string; caption: string; number?: number }) {
  const slot = Math.min(56, Math.floor((344 - (keys.length - 1) * 8) / keys.length));
  const x0 = (W - (keys.length * slot + (keys.length - 1) * 8)) / 2;
  const g = row(8);
  return (
    <Figure width={W} height={212} alt={alt} caption={caption} number={number}>
      {keys.map((k, i) => {
        const cx = x0 + i * (slot + 8) + slot / 2;
        const target = r2(180 + (cx - 180) * 0.45);
        return (
          <g key={k}>
            <Box x={cx - slot / 2} y={8} w={slot} h={30} />
            <Label x={cx} y={28} weight={600}>{k}</Label>
            <Arrow from={[cx, 38]} to={[target, 60]} />
          </g>
        );
      })}
      <Box x={90} y={62} w={180} h={30} tone="accent" fill="soft" dashed />
      <Label x={180} y={82} tone="accent" weight={600}>hash rule: ?</Label>
      <Arrow from={[180, 92]} to={[180, 114]} />
      <Buckets x={g.x} y={136} count={8} size={g.size} gap={GAP} />
      <Label x={180} y={202} tone="muted">8 buckets</Label>
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 7. movedKey: a key stored under one hash, then changed and looked up under another
// ---------------------------------------------------------------------------
const movedKeyProps = z.object({
  size: z.number().int().min(2).default(8),
  before: z.tuple([z.string(), z.number().int()]),
  after: z.tuple([z.string(), z.number().int()]),
});

function MovedKey({ size, before, after, alt, caption, number }: z.infer<typeof movedKeyProps> & { alt: string; caption: string; number?: number }) {
  const g = row(size);
  const bx = g.cx(before[1]);
  const ax = g.cx(after[1]);
  const lookLeft = ax > bx;
  return (
    <Figure width={W} height={164} alt={alt} caption={caption} number={number}>
      <Label x={180} y={16} tone="muted">{`the key changed from ${before[0]} to ${after[0]}`}</Label>
      <Label x={Math.max(bx, 12 + 45)} y={48} weight={600}>{`stored as ${before[0]}`}</Label>
      <Arrow from={[bx, 56]} to={[bx, 80]} />
      <Label x={lookLeft ? 348 : 12} y={48} anchor={lookLeft ? 'end' : 'start'} weight={600} tone="accent">{`looked up as ${after[0]}`}</Label>
      <Arrow from={[ax, 56]} to={[ax, 80]} tone="accent" />
      <Buckets x={g.x} y={96} count={size} size={g.size} gap={GAP} hot={[after[1]]} items={{ [before[1]]: [before[0]] }} />
      <Label x={12} y={152} tone="muted" anchor="start">entry still here</Label>
      <Label x={lookLeft ? 348 : 12} y={152} anchor={lookLeft ? 'end' : 'start'} tone="bad" weight={600}>empty: a miss</Label>
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 8. trace: one lookup from key to bucket
// ---------------------------------------------------------------------------
const traceProps = z.object({
  word: z.string(),
  hash: z.number().int(),
  size: z.number().int().min(1),
  bucket: z.number().int().min(0),
});

function Trace({ word: looked, hash, size, bucket, alt, caption, number }: z.infer<typeof traceProps> & { alt: string; caption: string; number?: number }) {
  const g = row(size);
  const tx = g.cx(bucket);
  return (
    <Figure width={W} height={226} alt={alt} caption={caption} number={number}>
      <Box x={130} y={8} w={100} h={30} />
      <Label x={180} y={28} weight={600}>{keyText(looked)}</Label>
      <Arrow from={[180, 38]} to={[180, 66]} />
      <Label x={192} y={58} anchor="start" tone="muted">hashKey</Label>
      <Box x={130} y={68} w={100} h={30} fill="soft" />
      <Label x={180} y={88} weight={600}>{String(hash)}</Label>
      <Arrow from={[180, 98]} to={[tx, 146]} tone="accent" />
      <Label x={240} y={128} anchor="end" tone="accent">{`mod ${size}`}</Label>
      <Buckets x={g.x} y={158} count={size} size={g.size} gap={GAP} hot={[bucket]} items={{ [bucket]: [looked] }} />
      <Label x={180} y={216} tone="ok" weight={600}>{`bucket ${bucket} holds ${keyText(looked)}: found`}</Label>
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 9. listVsTuple: a list can change, a tuple cannot
// ---------------------------------------------------------------------------
const listVsTupleProps = z.object({ list: z.array(z.number()), tuple: z.array(z.number()) });

function Cells({ items, x, extra }: { items: number[]; x: number; extra: boolean }) {
  const cell = 36;
  const n = items.length + (extra ? 1 : 0);
  const left = x + (160 - (n * cell + (n - 1) * 6)) / 2;
  return (
    <g>
      {items.map((v, i) => (
        <g key={i}>
          <Box x={left + i * (cell + 6)} y={34} w={cell} h={34} dashed={extra} tone={extra ? 'bad' : 'ok'} />
          <Label x={left + i * (cell + 6) + cell / 2} y={56} weight={600}>{String(v)}</Label>
        </g>
      ))}
      {extra && (
        <g>
          <Box x={left + items.length * (cell + 6)} y={34} w={cell} h={34} dashed tone="muted" fill="none" />
          <Label x={left + items.length * (cell + 6) + cell / 2} y={56} tone="muted">+</Label>
        </g>
      )}
    </g>
  );
}

function ListVsTuple({ list, tuple, alt, caption, number }: z.infer<typeof listVsTupleProps> & { alt: string; caption: string; number?: number }) {
  const show = (v: number[], open: string, close: string) => `${open}${v.join(', ')}${close}`;
  return (
    <Figure width={W} height={158} alt={alt} caption={caption} number={number}>
      <Line from={[180, 8]} to={[180, 150]} tone="muted" strokeWidth={1} dash="3 3" />
      <Label x={90} y={20} weight={600}>{`list ${show(list, '[', ']')}`}</Label>
      <Cells items={list} x={10} extra />
      <Label x={90} y={96} tone="muted">items can be added</Label>
      <Label x={90} y={116} tone="bad" weight={600}>hash would change</Label>
      <Label x={90} y={140} tone="bad">not a dict key</Label>
      <Label x={270} y={20} weight={600}>{`tuple ${show(tuple, '(', ')')}`}</Label>
      <Cells items={tuple} x={190} extra={false} />
      <Label x={270} y={96} tone="muted">items are fixed</Label>
      <Label x={270} y={116} tone="ok" weight={600}>hash holds still</Label>
      <Label x={270} y={140} tone="ok">can be a dict key</Label>
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 10. hashThenMod: key, then hash, then bucket
// ---------------------------------------------------------------------------
const hashThenModProps = z.object({
  word: z.string(),
  hash: z.number().int(),
  size: z.number().int().min(1),
  bucket: z.number().int().min(0),
});

function HashThenMod({ word: hashed, hash, size, bucket, alt, caption, number }: z.infer<typeof hashThenModProps> & { alt: string; caption: string; number?: number }) {
  const g = row(size);
  return (
    <Figure width={W} height={186} alt={alt} caption={caption} number={number}>
      <Box x={8} y={36} w={72} h={36} />
      <Label x={44} y={59} weight={600}>{keyText(hashed)}</Label>
      <Label x={44} y={92} tone="muted">key</Label>
      <Arrow from={[84, 54]} to={[140, 54]} />
      <Label x={112} y={44} tone="muted">hashKey</Label>
      <Box x={144} y={36} w={72} h={36} fill="soft" />
      <Label x={180} y={59} weight={600}>{String(hash)}</Label>
      <Label x={180} y={92} tone="muted">hash</Label>
      <Arrow from={[220, 54]} to={[276, 54]} tone="accent" />
      <Label x={248} y={44} tone="accent">{`mod ${size}`}</Label>
      <Box x={280} y={36} w={72} h={36} tone="accent" fill="soft" strokeWidth={2.2} />
      <Label x={316} y={59} weight={600} tone="accent">{String(bucket)}</Label>
      <Label x={316} y={92} tone="muted">bucket</Label>
      <Buckets x={g.x} y={134} count={size} size={g.size} gap={GAP} hot={[bucket]} items={{ [bucket]: [hashed] }} />
    </Figure>
  );
}

export default defineFigures({
  drawers: { props: drawersProps, Component: Drawers },
  hashSteps: { props: hashStepsProps, Component: HashSteps },
  bucketRow: { props: bucketRowProps, Component: BucketRow },
  modCheck: { props: modCheckProps, Component: ModCheck },
  spread: { props: spreadProps, Component: Spread },
  keyRow: { props: keyRowProps, Component: KeyRow },
  movedKey: { props: movedKeyProps, Component: MovedKey },
  trace: { props: traceProps, Component: Trace },
  listVsTuple: { props: listVsTupleProps, Component: ListVsTuple },
  hashThenMod: { props: hashThenModProps, Component: HashThenMod },
});
