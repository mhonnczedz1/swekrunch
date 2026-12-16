import { PathLab } from '@/features/path/dev/path-lab';
import type { LabFixture } from '@/features/path/dev/path-lab';

// Not imported from the client module: a server page only gets references to a client module's values.
const FIXTURES: readonly LabFixture[] = ['states', 'thirty', 'long', 'empty'];

export const metadata = { title: 'Path lab' };

export default async function PathLabPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const raw = Array.isArray(params.fixture) ? params.fixture[0] : params.fixture;
  const fixture = FIXTURES.find((f) => f === raw) ?? 'states';
  const live = (Array.isArray(params.live) ? params.live[0] : params.live) === '1';
  return <PathLab fixture={fixture} live={live} />;
}
