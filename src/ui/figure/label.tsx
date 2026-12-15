import { FIG_TEXT } from '../tokens';
import { TEXT_VAR, type FigTone } from './tones';

export type FigTextSize = keyof typeof FIG_TEXT;

export function Label({
  x,
  y,
  children,
  size = 'sm',
  weight = 400,
  tone = 'ink',
  anchor = 'middle',
  font = 'mono',
  halo = false,
}: {
  x: number;
  y: number;
  children: string | number;
  size?: FigTextSize;
  weight?: 400 | 600;
  tone?: FigTone;
  anchor?: 'start' | 'middle' | 'end';
  font?: 'mono' | 'sans';
  halo?: boolean;
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      fontSize={FIG_TEXT[size]}
      fontWeight={weight}
      style={{
        fontFamily: font === 'mono' ? 'var(--font-mono, monospace)' : 'var(--font-body, sans-serif)',
        fill: TEXT_VAR[tone],
        ...(halo ? { stroke: 'var(--fig-halo)', strokeWidth: 3, paintOrder: 'stroke' } : null),
      }}
    >
      {children}
    </text>
  );
}
