import { EngineLab } from '@/engine/dev/engine-lab';
import type { LabView } from '@/engine/dev/engine-lab';

export const metadata = { title: 'Engine lab' };

const VIEWS: readonly LabView[] = ['gallery', 'path', 'hop', 'rise'];

export default async function EngineLabPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);
  const view = VIEWS.find((v) => v === one(params.view)) ?? 'gallery';
  const n = Number(one(params.islands));
  const islands = Number.isInteger(n) ? Math.min(60, Math.max(1, n)) : 30;
  return <EngineLab view={view} islands={islands} scroller={one(params.scroller) === '1'} />;
}
