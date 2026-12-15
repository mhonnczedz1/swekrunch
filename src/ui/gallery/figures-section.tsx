import { Arrow } from '../figure/arrow';
import { Box } from '../figure/box';
import { Buckets } from '../figure/buckets';
import { Figure } from '../figure/figure';
import { Gauge } from '../figure/gauge';
import { Label } from '../figure/label';
import { Line } from '../figure/line';
import { Tree } from '../figure/tree';

const TREE_NODES = [
  { x: 250, y: 46, label: 'k4', hot: true },
  { x: 200, y: 106, label: 'k2' },
  { x: 300, y: 106, label: 'k6' },
  { x: 175, y: 166, label: 'k1' },
  { x: 225, y: 166, label: 'k3' },
  { x: 275, y: 166, label: 'k5' },
  { x: 325, y: 166, label: 'k7' },
];
const TREE_EDGES = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]] as const;

export function FiguresSection() {
  return (
    <div>
      <Figure height={66} number={3} alt="Load factor gauge: 4 of 5 buckets used, past the resize line" caption="Load factor, with the resize line">
        <Gauge x={8} y={24} width={344} value={0.8} threshold={0.75} thresholdLabel="resize above 0.75" valueLabel="4 ÷ 5 = 0.8" />
      </Figure>

      <Figure
        width={246}
        height={150}
        mini
        alt="Five buckets; bucket 2 holds a chain of cat, dog and elk"
        caption="The chain grows down from bucket 2"
      >
        <Buckets x={8} y={22} count={5} size={40} hot={[2]} items={{ 0: ['bee'], 2: ['cat', 'dog', 'elk'], 3: ['owl'] }} />
      </Figure>

      <Figure
        height={300}
        number={7}
        alt="A table of 5 buckets doubles to 10, shortening the longest chain from 3 to 2"
        caption="Doubling shortens the chain from 3 to 2"
      >
        <Label x={6} y={14} anchor="start" weight={600}>before: 5 buckets, 4 items</Label>
        <Buckets x={6} y={40} count={5} size={30} hot={[2]} items={{ 2: ['cat', 'dog', 'elk'], 3: ['owl'] }} />
        <Gauge x={200} y={52} width={152} value={0.8} threshold={0.75} thresholdLabel="resize line" />
        <Label x={276} y={96}>load 0.8</Label>
        <Arrow from={[30, 160]} to={[30, 182]} tone="accent" strokeWidth={2} />
        <Label x={44} y={176} tone="accent" anchor="start" weight={600}>double, re-place every item</Label>
        <Label x={6} y={206} anchor="start" weight={600}>after: 10 buckets, load 0.4</Label>
        <Buckets x={6} y={230} count={10} size={29} gap={5} hot={[2]} items={{ 2: ['dog', 'elk'], 3: ['owl'], 7: ['cat'] }} />
      </Figure>

      <Figure
        height={220}
        number={6}
        alt="The same 7 keys as a long chain needing n checks, and as a balanced tree needing about log n checks"
        caption="Same 7 keys: a long chain vs. a balanced tree"
      >
        <Label x={60} y={16} weight={600}>chain: n checks</Label>
        <Label x={250} y={16} weight={600}>tree: ~log n checks</Label>
        {Array.from({ length: 7 }, (_, i) => {
          const y = 28 + i * 27;
          return (
            <g key={i}>
              <Box x={25} y={y} w={60} h={18} />
              <Label x={55} y={y + 13}>{`k${i + 1}`}</Label>
              {i > 0 && <Line from={[55, y - 9]} to={[55, y]} strokeWidth={2} />}
            </g>
          );
        })}
        <Tree nodes={TREE_NODES} edges={TREE_EDGES} />
      </Figure>
    </div>
  );
}
