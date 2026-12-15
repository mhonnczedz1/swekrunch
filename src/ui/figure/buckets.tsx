import { Box } from './box';
import { Label } from './label';
import { Line } from './line';

export function Buckets({
  x,
  y,
  count,
  size,
  gap = 6,
  hot = [],
  items = {},
}: {
  x: number;
  y: number;
  count: number;
  size: number;
  gap?: number;
  hot?: readonly number[];
  items?: Readonly<Record<number, readonly string[]>>;
}) {
  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const bx = x + i * (size + gap);
        const isHot = hot.includes(i);
        const keys = items[i] ?? [];
        const tone = isHot ? 'accent' : 'ink';
        return (
          <g key={i}>
            <Box x={bx} y={y} w={size} h={size} fill={isHot ? 'soft' : 'card'} tone={tone} strokeWidth={isHot ? 2.2 : 1.5} />
            <Label x={bx + size / 2} y={y - 6} tone="muted">{i}</Label>
            {keys[0] !== undefined && (
              <Label x={bx + size / 2} y={y + size / 2 + 4} weight={600}>{keys[0]}</Label>
            )}
            {keys.slice(1).map((k, j) => {
              const by = y + size + 12 + j * 32;
              return (
                <g key={j}>
                  <Line from={[bx + size / 2, by - 12]} to={[bx + size / 2, by]} tone={tone} strokeWidth={2} />
                  <Box x={bx + 1} y={by} w={size - 2} h={20} tone={tone} />
                  <Label x={bx + size / 2} y={by + 14} weight={600}>{k}</Label>
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}
