import { Label } from './label';
import { Line } from './line';

export function Tree({
  nodes,
  edges,
  r = 16,
}: {
  nodes: readonly { x: number; y: number; label: string; hot?: boolean }[];
  edges: readonly (readonly [number, number])[];
  r?: number;
}) {
  return (
    <g>
      {edges.map(([a, b], i) => (
        <Line key={i} from={[nodes[a].x, nodes[a].y]} to={[nodes[b].x, nodes[b].y]} />
      ))}
      {nodes.map((n, i) => (
        <g key={i}>
          <circle
            cx={n.x}
            cy={n.y}
            r={r}
            style={{ fill: 'var(--card)', stroke: n.hot ? 'var(--accent)' : 'var(--ink)', strokeWidth: n.hot ? 2.2 : 1.5 }}
          />
          <Label x={n.x} y={n.y + 4}>{n.label}</Label>
        </g>
      ))}
    </g>
  );
}
