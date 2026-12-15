// The voxel version of the bucketScene figure: a row of bucket blocks with one block stacked per key, as in the
// 06 See it scene (docs/design/explorations/06-lesson.html, drawSee). Static: no actors, no riseIn.
// The pure builders (`bucketItems`, `bucketScene`, `bucketLabels`) are separate from the React parts so tests
// can check them without a browser. Colors for the key text are fixed per theme (white-ish on the blocks).
import { useMemo } from 'react';
import { VoxelScene, useDocumentTheme, useVoxelRender } from '@/engine/react';
import { fmt, project } from '@/engine';
import type { Item, RenderLayers, Scene, ThemeName, Tracker } from '@/engine';

export const U = 34;
const KEY_SIZE = 12.5;
const NUM_SIZE = 12.5;

export type BucketProps = { size: number; items: readonly (readonly [string, number])[]; hot?: number | readonly number[] };

const hotList = (hot: BucketProps['hot']): number[] => (hot === undefined ? [] : typeof hot === 'number' ? [hot] : [...hot]);

/** Blocks for one frame: a base (or lot, when hot) row, then a learned (or current, when hot) block per key stacked by z. */
export function bucketItems({ size, items, hot }: BucketProps): Item[] {
  const hots = hotList(hot);
  const out: Item[] = [];
  for (let i = 0; i < size; i++) out.push({ x: i, y: 0, z: 0, t: hots.includes(i) ? 'lot' : 'base' });
  const height: Record<number, number> = {};
  for (const [, bucket] of items) {
    const z = (height[bucket] = (height[bucket] ?? 0) + 1);
    out.push({ x: bucket, y: 0, z, t: hots.includes(bucket) ? 'current' : 'learned' });
  }
  return out;
}

export const bucketScene = (props: BucketProps): Scene => ({ items: bucketItems(props), u: U, pad: 0.5 });

const INK: Record<ThemeName, { ink: string; halo: string }> = {
  light: { ink: '#ffffff', halo: '#0e1866' },
  dark: { ink: '#fff4dc', halo: '#120c09' },
};

/** The `over` layer: each key on the front face of its block, then the bucket numbers under the row. */
export function bucketLabels({ size, items, hot }: BucketProps, theme: ThemeName): (u: number, track: Tracker) => string {
  const hots = hotList(hot);
  const { ink, halo } = INK[theme];
  return (u, track) => {
    let out = '';
    const height: Record<number, number> = {};
    for (const [key, bucket] of items) {
      const z = (height[bucket] = (height[bucket] ?? 0) + 1);
      const p = project(bucket + 0.5, 1, z + 0.45, u);
      const skew = `skewY(30) translate(0 ${fmt(-p[0] * Math.tan(Math.PI / 6))})`;
      out += `<text x="${fmt(p[0])}" y="${fmt(p[1] + 4)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="${KEY_SIZE}" font-weight="600" fill="${ink}" stroke="${halo}" stroke-width="3" paint-order="stroke" transform="${skew}">${key}</text>`;
    }
    for (let i = 0; i < size; i++) {
      const p = project(i + 0.5, 1.15, 0, u);
      track([[p[0] - 9, p[1] + 2], [p[0] + 9, p[1] + 20]]);
      const on = hots.includes(i);
      out += `<text x="${fmt(p[0])}" y="${fmt(p[1] + 15)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="${NUM_SIZE}" font-weight="${on ? 600 : 400}" style="fill:var(${on ? '--accent-text' : '--ink'})">${i}</text>`;
    }
    return out;
  };
}

/** The scene, its labels, and the size of its view box for one frame, following the document theme. */
export function useBucketModel(props: BucketProps) {
  const theme = useDocumentTheme();
  const { size, items, hot } = props;
  const itemsKey = JSON.stringify(items);
  const hotKey = JSON.stringify(hot ?? null);
  /* eslint-disable react-hooks/exhaustive-deps -- the keys stand for the props by value */
  const scene = useMemo(() => bucketScene({ size, items, hot }), [size, itemsKey, hotKey]);
  const layers = useMemo<RenderLayers>(() => ({ over: bucketLabels({ size, items, hot }, theme) }), [size, itemsKey, hotKey, theme]);
  /* eslint-enable react-hooks/exhaustive-deps */
  const { viewBox } = useVoxelRender(scene, theme, layers);
  return { scene, layers, theme, width: Math.ceil(viewBox.w), height: Math.ceil(viewBox.h) };
}

/** Draws the model inside the design-system Figure's svg, at its natural size and centered in the frame. */
export function BucketVoxels({ model, frame }: { model: ReturnType<typeof useBucketModel>; frame: number }) {
  return (
    <svg x={(frame - model.width) / 2} y={0} width={model.width} height={model.height}>
      <VoxelScene scene={model.scene} theme={model.theme} layers={model.layers} />
    </svg>
  );
}
