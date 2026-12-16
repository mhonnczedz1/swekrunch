import { NavLab } from '@/features/nav/dev/nav-lab';
import type { NavLabFacts } from '@/features/nav/dev/nav-lab';

// Not imported from the client module: a server page only gets references to a client module's values.
const FACTS: readonly NavLabFacts[] = ['empty', 'mvp', 'full', 'long'];

export const metadata = { title: 'Nav lab' };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function NavLabPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const facts = FACTS.find((f) => f === first(params.facts)) ?? 'empty';
  const path = first(params.path) ?? '/';
  return <NavLab facts={facts} path={path.startsWith('/') ? path : '/'} />;
}
