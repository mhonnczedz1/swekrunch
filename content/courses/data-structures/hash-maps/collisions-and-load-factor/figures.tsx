// Figures for "Collisions and load factor". Flat, on the design-system primitives only; the Lessons player moves
// between frames, so nothing here animates. `bucketScene` is a flat stand-in (same name, props, frames, and alt
// text) until the voxel scene replaces its body. Every number matches lesson.yaml and the lesson's illustrative
// hashes (cat 7, dog 12, owl 3, elk 22, ant 9, bee 15, yak 4; mod 5 gives 2, 2, 3, 2, 4, 0, 4).
import { z } from 'zod';
import { defineFigures } from '@/content/figures.ts';
import { Arrow, Box, Buckets, Figure, Gauge, Label, Line, Tree } from '@/ui';

const W = 360;
const GAP = 6;
type Common = { alt: string; caption: string; number?: number };

/** Geometry of a row of `count` bucket squares, centered in the 360-unit frame. */
function row(count: number, cap: number, left?: number) {
  const size = Math.min(cap, Math.floor((344 - (count - 1) * GAP) / count));
  const x = left ?? (W - (count * size + (count - 1) * GAP)) / 2;
  return { size, x, cx: (i: number) => x + i * (size + GAP) + size / 2 };
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const quoted = (word: string) => `"${word}"`;

const pair = z.tuple([z.string(), z.number().int().min(0)]);
const hotProp = z.union([z.number().int().min(0), z.array(z.number().int().min(0))]).optional();
const hotList = (hot: number | number[] | undefined): number[] => (hot === undefined ? [] : Array.isArray(hot) ? hot : [hot]);

/** The bucket-to-keys map that `Buckets` draws. */
function group(items: readonly (readonly [string, number])[]): Record<number, string[]> {
  const out: Record<number, string[]> = {};
  for (const [key, bucket] of items) out[bucket] = [...(out[bucket] ?? []), key];
  return out;
}
const longest = (items: readonly (readonly [string, number])[]) => Math.max(0, ...Object.values(group(items)).map((g) => g.length));
/** Bottom edge of a bucket row whose longest chain holds `m` keys (extra keys stack 32 apart below the bucket). */
const bottom = (y: number, size: number, m: number) => (m >= 2 ? y + size + 12 + (m - 2) * 32 + 20 : y + size);

// ---------------------------------------------------------------------------
// 1. coats: a coat check with hooks; two coats share hook 2
// ---------------------------------------------------------------------------
const coatsProps = z.object({ hooks: z.number().int().min(1).max(6), coats: z.array(pair).min(1) });

function Coats({ hooks, coats, alt, caption, number }: z.infer<typeof coatsProps> & Common) {
  const gap = 340 / hooks;
  const cx = (i: number) => 10 + gap * (i + 0.5);
  const byHook = group(coats);
  const shared = Object.entries(byHook).find(([, names]) => names.length > 1);
  const sharedAt = shared ? Number(shared[0]) : -1;
  return (
    <Figure width={W} height={shared ? 168 : 112} alt={alt} caption={caption} number={number}>
      <Line from={[10, 30]} to={[350, 30]} strokeWidth={3} />
      {Array.from({ length: hooks }, (_, i) => {
        const names = byHook[i] ?? [];
        const hot = names.length > 1;
        return (
          <g key={i}>
            <Label x={cx(i)} y={20} tone={hot ? 'accent' : 'muted'} weight={600}>{`hook ${i}`}</Label>
            <Line from={[cx(i), 30]} to={[cx(i), 50]} tone={hot ? 'accent' : 'ink'} strokeWidth={2.6} />
            {names.map((name, j) => (
              <g key={j}>
                {j > 0 && <Line from={[cx(i), 50 + j * 54 - 14]} to={[cx(i), 50 + j * 54]} tone="accent" strokeWidth={2} />}
                <Box x={cx(i) - 26} y={50 + j * 54} w={52} h={40} tone={hot ? 'accent' : 'ink'} fill={j > 0 ? 'soft' : 'card'} strokeWidth={1.7} />
                <Label x={cx(i)} y={74 + j * 54} weight={600}>{name}</Label>
              </g>
            ))}
          </g>
        );
      })}
      {shared && (
        <g>
          <Label x={cx(sharedAt) + 34} y={122} anchor="start" tone="accent" weight={600}>same hook,</Label>
          <Label x={cx(sharedAt) + 34} y={140} anchor="start" tone="accent" weight={600}>chained on</Label>
        </g>
      )}
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 2. keys: seven keys, each hashed, then mod 5 into a bucket
// ---------------------------------------------------------------------------
const keysProps = z.object({ size: z.number().int().min(1).default(5), keys: z.array(z.tuple([z.string(), z.number().int()])).min(1) });

function Keys({ size, keys, alt, caption, number }: z.infer<typeof keysProps> & Common) {
  const counts: number[] = Array.from({ length: size }, () => 0);
  for (const [, h] of keys) counts[h % size] = (counts[h % size] ?? 0) + 1;
  const height = Math.max(26 + keys.length * 30, 26 + size * 42) + 4;
  return (
    <Figure width={W} height={height} alt={alt} caption={caption} number={number}>
      <Label x={56} y={16} tone="muted">key → hash</Label>
      <Label x={190} y={16} tone="muted">{`mod ${size}`}</Label>
      <Label x={296} y={16} tone="muted">bucket</Label>
      {keys.map(([k, h], i) => (
        <g key={k}>
          <Box x={6} y={26 + i * 30} w={100} h={22} />
          <Label x={56} y={42 + i * 30}>{`${k} → ${h}`}</Label>
        </g>
      ))}
      {counts.map((c, j) => (
        <g key={j}>
          <Box x={278} y={26 + j * 42} w={36} h={34} tone={c > 1 ? 'accent' : 'ink'} fill={c > 1 ? 'soft' : 'card'} strokeWidth={c > 1 ? 2.2 : 1.5} />
          <Label x={296} y={48 + j * 42} weight={600}>{String(j)}</Label>
          {c === 0 && <Label x={318} y={48 + j * 42} anchor="start" tone="muted">empty</Label>}
        </g>
      ))}
      {keys.map(([k, h], i) => {
        const j = h % size;
        const hot = (counts[j] ?? 0) > 1;
        return <Arrow key={k} from={[108, 37 + i * 30]} to={[274, 43 + j * 42]} tone={hot ? 'accent' : 'ink'} strokeWidth={hot ? 1.8 : 1.2} />;
      })}
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 3. chain: colliding keys stack down from one bucket
// ---------------------------------------------------------------------------
const chainProps = z.object({ size: z.number().int().min(1).default(5), items: z.array(pair), hot: hotProp });

function Chain({ size, items, hot, alt, caption, number }: z.infer<typeof chainProps> & Common) {
  const g = row(size, 44);
  const y = 28;
  const hots = hotList(hot);
  const depth = hots.length > 0 ? longest(items.filter((i) => i[1] === hots[0])) : 1;
  const end = bottom(y, g.size, longest(items));
  return (
    <Figure width={W} height={end + 36} alt={alt} caption={caption} number={number}>
      <Buckets x={g.x} y={y} count={size} size={g.size} gap={GAP} hot={hots} items={group(items)} />
      {hots.length > 0 && (
        <Label x={180} y={end + 24} tone="accent" weight={600}>{`bucket ${hots[0]}: chain of ${depth}`}</Label>
      )}
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 4. open: a taken bucket sends the key on to the next free one
// ---------------------------------------------------------------------------
const openProps = z.object({ size: z.number().int().min(1).default(5), items: z.array(pair), hot: hotProp, note: z.string().optional() });

function Open({ size, items, hot, note, alt, caption, number }: z.infer<typeof openProps> & Common) {
  const g = row(size, 44);
  const y = 28;
  const hots = hotList(hot);
  const home = hots.length > 0 ? Math.max(0, (hots[0] as number) - 1) : -1;
  const path = home >= 0 ? [home, ...hots] : [];
  const base = y + g.size;
  return (
    <Figure width={W} height={base + (note ? 72 : 52)} alt={alt} caption={caption} number={number}>
      <Buckets x={g.x} y={y} count={size} size={g.size} gap={GAP} hot={hots} items={group(items)} />
      {path.slice(1).map((to, i) => {
        const from = path[i] as number;
        return <Arrow key={to} from={[g.cx(from), base]} to={[g.cx(to), base]} via={[(g.cx(from) + g.cx(to)) / 2, base + 34]} tone="accent" strokeWidth={1.8} />;
      })}
      {note && <Label x={180} y={base + 62} tone="muted">{note}</Label>}
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 5. loadGauge: how full the table is, against the resize line
// ---------------------------------------------------------------------------
const loadGaugeProps = z.object({ value: z.number().min(0), threshold: z.number().min(0).max(1), label: z.string().optional() });

function LoadGauge({ value, threshold, label, alt, caption, number }: z.infer<typeof loadGaugeProps> & Common) {
  return (
    <Figure width={W} height={74} alt={alt} caption={caption} number={number}>
      <Gauge x={8} y={28} width={344} value={Math.min(value, 1)} threshold={threshold} thresholdLabel={`resize above ${threshold}`} valueLabel={label} />
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 6. bucketScene: a table filling up, one key at a time (flat stand-in for the voxel scene)
// ---------------------------------------------------------------------------
const bucketSceneProps = z.object({ size: z.number().int().min(1).default(5), items: z.array(pair).default([]), hot: hotProp });

function BucketScene({ size, items, hot, alt, caption, number }: z.infer<typeof bucketSceneProps> & Common) {
  const g = row(size, 36);
  const load = r2(items.length / size);
  return (
    <Figure width={W} height={196} alt={alt} caption={caption} number={number}>
      <Buckets x={g.x} y={30} count={size} size={g.size} gap={GAP} hot={hotList(hot)} items={group(items)} />
      <Label x={180} y={186} tone={load > 0.75 ? 'accent' : 'muted'} weight={600}>{`load factor ${items.length} / ${size} = ${load}`}</Label>
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 7. tableCheck: count the buckets and the items (never the answer)
// ---------------------------------------------------------------------------
const tableCheckProps = z.object({ buckets: z.number().int().min(1).max(10), items: z.number().int().min(0) });

function TableCheck({ buckets, items, alt, caption, number }: z.infer<typeof tableCheckProps> & Common) {
  const g = row(buckets, 36);
  const filled = (i: number) => Math.round(((i + 1) * items) / buckets) > Math.round((i * items) / buckets);
  const dots: Record<number, string[]> = {};
  for (let i = 0; i < buckets; i++) if (filled(i)) dots[i] = ['●'];
  return (
    <Figure width={W} height={146} alt={alt} caption={caption} number={number}>
      <Buckets x={g.x} y={26} count={buckets} size={g.size} gap={GAP} items={dots} />
      <Gauge x={8} y={112} width={344} value={null} threshold={0.75} thresholdLabel="resize above 0.75" valueLabel="how full?" />
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 8. trace: walk a chain until a key matches
// ---------------------------------------------------------------------------
const traceProps = z.object({ bucket: z.number().int().min(0), chain: z.array(z.string()).min(1).max(4), target: z.string() });

function Trace({ bucket, chain, target, alt, caption, number }: z.infer<typeof traceProps> & Common) {
  const hit = chain.indexOf(target);
  const step = chain.length > 1 ? Math.min(80, (344 - 112 - 56) / (chain.length - 1)) : 0;
  const cx = (i: number) => 112 + i * step + 28;
  return (
    <Figure width={W} height={112} alt={alt} caption={caption} number={number}>
      <Label x={41} y={26} tone="muted">{`hash → ${bucket}`}</Label>
      <Box x={6} y={36} w={70} h={30} tone="accent" fill="soft" strokeWidth={2.2} />
      <Label x={41} y={56} weight={600}>{`bucket ${bucket}`}</Label>
      {chain.map((k, i) => {
        const found = i === hit;
        const reached = hit < 0 || i <= hit;
        return (
          <g key={k}>
            <Arrow from={[i === 0 ? 76 : cx(i - 1) + 28, 51]} to={[cx(i) - 31, 51]} tone="accent" />
            <Box x={cx(i) - 28} y={36} w={56} h={30} tone={found ? 'ok' : 'ink'} strokeWidth={found ? 2.4 : 1.5} />
            <Label x={cx(i)} y={56} weight={600}>{k}</Label>
            <Label x={cx(i)} y={26} tone={found ? 'ok' : 'muted'} weight={found ? 600 : 400}>{`${k}? ${found ? 'yes' : reached ? 'no' : '-'}`}</Label>
          </g>
        );
      })}
      <Label x={180} y={100} tone="ok" weight={600}>{hit >= 0 ? `${hit + 1} checks to find ${quoted(target)}` : `${chain.length} checks, not found`}</Label>
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 9. allInOne: every key in one bucket, so one long chain
// ---------------------------------------------------------------------------
const allInOneProps = z.object({ size: z.number().int().min(1).default(5), bucket: z.number().int().min(0), keys: z.array(z.string()).min(1) });

function AllInOne({ size, bucket, keys, alt, caption, number }: z.infer<typeof allInOneProps> & Common) {
  const g = row(size, 36);
  const y = 28;
  const end = bottom(y, g.size, keys.length);
  const left = g.cx(bucket) > 180;
  const tx = left ? g.cx(bucket) - g.size / 2 - 24 : g.cx(bucket) + g.size / 2 + 24;
  const anchor = left ? 'end' : 'start';
  return (
    <Figure width={W} height={end + 12} alt={alt} caption={caption} number={number}>
      <Buckets x={g.x} y={y} count={size} size={g.size} gap={GAP} hot={[bucket]} items={{ [bucket]: keys }} />
      <Label x={tx} y={y + g.size + 52} anchor={anchor} tone="accent" weight={600}>{`${keys.length} items,`}</Label>
      <Label x={tx} y={y + g.size + 70} anchor={anchor} tone="accent" weight={600}>one chain</Label>
      <Label x={tx} y={y + g.size + 94} anchor={anchor} tone="muted">{`${size - 1} buckets empty`}</Label>
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 10. chainVsTree: the same keys as a long chain and as a balanced tree
// ---------------------------------------------------------------------------
const chainVsTreeProps = z.object({ count: z.number().int().min(1).max(7) });

function ChainVsTree({ count, alt, caption, number }: z.infer<typeof chainVsTreeProps> & Common) {
  // Heap order (0 is the root, i has children 2i+1 and 2i+2), labeled by in-order rank so it reads as a search tree.
  const rank: number[] = [];
  let next = 1;
  const walk = (i: number) => {
    if (i >= count) return;
    walk(2 * i + 1);
    rank[i] = next++;
    walk(2 * i + 2);
  };
  walk(0);
  const nodes = Array.from({ length: count }, (_, i) => {
    const level = Math.floor(Math.log2(i + 1));
    const pos = i + 1 - 2 ** level;
    return { x: r2(250 + (pos - (2 ** level - 1) / 2) * (200 / 2 ** level)), y: 50 + level * 60, label: `k${rank[i]}`, hot: i === 0 };
  });
  const edges: [number, number][] = Array.from({ length: count - 1 }, (_, j) => [Math.floor(j / 2), j + 1]);
  return (
    <Figure width={W} height={Math.max(28 + count * 27 + 4, 50 + 120 + 28)} alt={alt} caption={caption} number={number}>
      <Label x={8} y={16} anchor="start" weight={600}>{`chain: ${count} checks`}</Label>
      <Label x={255} y={16} weight={600}>tree: ~log n checks</Label>
      {Array.from({ length: count }, (_, i) => (
        <g key={i}>
          {i > 0 && <Line from={[55, 28 + i * 27 - 9]} to={[55, 28 + i * 27]} strokeWidth={2} />}
          <Box x={25} y={28 + i * 27} w={60} h={18} />
          <Label x={55} y={28 + i * 27 + 13}>{`k${i + 1}`}</Label>
        </g>
      ))}
      <Tree nodes={nodes} edges={edges} />
    </Figure>
  );
}

// ---------------------------------------------------------------------------
// 11. resize: the table doubles and every item is re-placed
// ---------------------------------------------------------------------------
const tableState = z.object({ size: z.number().int().min(1), items: z.array(pair) });
const resizeProps = z.object({ threshold: z.number().min(0).max(1), before: tableState, after: tableState });

function Resize({ threshold, before, after, alt, caption, number }: z.infer<typeof resizeProps> & Common) {
  const crowded = (items: readonly (readonly [string, number])[]) =>
    Object.entries(group(items)).filter(([, ks]) => ks.length > 1).map(([b]) => Number(b));
  const gb = row(before.size, 30, 8);
  const ga = row(after.size, 30);
  const loadBefore = r2(before.items.length / before.size);
  const loadAfter = r2(after.items.length / after.size);
  const yb = 44;
  const bb = bottom(yb, gb.size, longest(before.items));
  const ya = bb + 76;
  const end = bottom(ya, ga.size, longest(after.items));
  return (
    <Figure width={W} height={end + 8} alt={alt} caption={caption} number={number}>
      <Label x={8} y={16} anchor="start" weight={600}>{`before: ${before.size} buckets, ${before.items.length} items`}</Label>
      <Buckets x={gb.x} y={yb} count={before.size} size={gb.size} gap={GAP} hot={crowded(before.items)} items={group(before.items)} />
      <Gauge x={222} y={62} width={130} value={Math.min(loadBefore, 1)} threshold={threshold} thresholdLabel={`limit ${threshold}`} valueLabel={`load ${loadBefore}`} />
      <Arrow from={[24, bb + 8]} to={[24, bb + 30]} tone="accent" strokeWidth={2} />
      <Label x={38} y={bb + 24} anchor="start" tone="accent" weight={600}>double, re-place every item</Label>
      <Label x={8} y={bb + 54} anchor="start" weight={600}>{`after: ${after.size} buckets, load ${loadAfter}`}</Label>
      <Buckets x={ga.x} y={ya} count={after.size} size={ga.size} gap={GAP} hot={crowded(after.items)} items={group(after.items)} />
    </Figure>
  );
}

export default defineFigures({
  coats: { props: coatsProps, Component: Coats },
  keys: { props: keysProps, Component: Keys },
  loadGauge: { props: loadGaugeProps, Component: LoadGauge },
  chain: { props: chainProps, Component: Chain },
  open: { props: openProps, Component: Open },
  bucketScene: { props: bucketSceneProps, Component: BucketScene },
  tableCheck: { props: tableCheckProps, Component: TableCheck },
  trace: { props: traceProps, Component: Trace },
  allInOne: { props: allInOneProps, Component: AllInOne },
  chainVsTree: { props: chainVsTreeProps, Component: ChainVsTree },
  resize: { props: resizeProps, Component: Resize },
});
