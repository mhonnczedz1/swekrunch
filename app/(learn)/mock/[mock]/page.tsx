import { listMockParams } from '@/content/catalog';
import { MockRunPlaceholder } from './placeholder';

export const dynamicParams = false;

export function generateStaticParams() {
  return listMockParams();
}

export default async function Page({ params }: { params: Promise<{ mock: string }> }) {
  const { mock } = await params;
  return (
    <>
      <h1>Mock: {mock}</h1>
      <MockRunPlaceholder mock={mock} />
    </>
  );
}
