import { SHAPE_VAR, type FigTone } from './tones';

export function Line({
  from,
  to,
  tone = 'ink',
  strokeWidth = 1.4,
  dash,
}: {
  from: [number, number];
  to: [number, number];
  tone?: FigTone;
  strokeWidth?: number;
  dash?: string;
}) {
  return (
    <line
      x1={from[0]}
      y1={from[1]}
      x2={to[0]}
      y2={to[1]}
      style={{ stroke: SHAPE_VAR[tone], strokeWidth, ...(dash ? { strokeDasharray: dash } : null) }}
    />
  );
}
