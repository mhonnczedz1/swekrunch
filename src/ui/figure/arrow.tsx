'use client';

import { useContext } from 'react';
import { FigureMarkers } from './figure';
import { SHAPE_VAR } from './tones';

export function Arrow({
  from,
  to,
  via,
  tone = 'ink',
  strokeWidth = 1.4,
}: {
  from: [number, number];
  to: [number, number];
  via?: [number, number];
  tone?: 'ink' | 'accent';
  strokeWidth?: number;
}) {
  const markers = useContext(FigureMarkers);
  const d = via
    ? `M${from[0]},${from[1]} Q${via[0]},${via[1]} ${to[0]},${to[1]}`
    : `M${from[0]},${from[1]} L${to[0]},${to[1]}`;
  return (
    <path
      d={d}
      markerEnd={`url(#${markers[tone]})`}
      style={{ fill: 'none', stroke: SHAPE_VAR[tone], strokeWidth }}
    />
  );
}
