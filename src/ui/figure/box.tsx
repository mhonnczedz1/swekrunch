import { FILL_VAR, SHAPE_VAR, type FigTone } from './tones';

export function Box({
  x,
  y,
  w,
  h,
  rx = 3,
  tone = 'ink',
  fill = 'card',
  strokeWidth = 1.5,
  dashed = false,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  rx?: number;
  tone?: FigTone;
  fill?: 'card' | 'soft' | 'none';
  strokeWidth?: number;
  dashed?: boolean;
}) {
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={rx}
      style={{
        fill: FILL_VAR[fill],
        stroke: SHAPE_VAR[tone],
        strokeWidth,
        ...(dashed ? { strokeDasharray: '4 3' } : null),
      }}
    />
  );
}
