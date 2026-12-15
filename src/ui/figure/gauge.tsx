import { Label } from './label';
import { Line } from './line';
import { r2 } from './tones';

export function Gauge({
  x,
  y,
  width,
  value,
  threshold,
  thresholdLabel,
  valueLabel,
}: {
  x: number;
  y: number;
  width: number;
  value: number | null;
  threshold: number;
  thresholdLabel: string;
  valueLabel?: string;
}) {
  const t = r2(x + width * threshold);
  return (
    <g>
      <rect x={x} y={y} width={width} height={12} rx={6} style={{ fill: 'var(--card)', stroke: 'var(--ink)', strokeWidth: 1.5 }} />
      {value !== null && (
        <rect
          x={x}
          y={y}
          width={r2(width * value)}
          height={12}
          rx={6}
          style={{ fill: value > threshold ? 'var(--accent)' : 'var(--ink)' }}
        />
      )}
      <Line from={[t, y - 6]} to={[t, y + 18]} strokeWidth={2} dash="3 2" />
      <Label x={t} y={y - 10} weight={600}>{thresholdLabel}</Label>
      <Label x={x} y={y + 30} tone="muted" anchor="start">0</Label>
      <Label x={x + width} y={y + 30} tone="muted" anchor="end">1</Label>
      {valueLabel ? <Label x={x + width / 2} y={y + 30}>{valueLabel}</Label> : null}
    </g>
  );
}
