import type { Metadata } from 'next';
import { ConsentScreen } from '@/components/auth/consent-screen';
import { firstOf, type SearchParams } from '@/lib/search-params';

export const metadata: Metadata = { title: 'Autorizar aplicativo' };

export default async function ConsentPage({ searchParams }: { searchParams: SearchParams }) {
  return <ConsentScreen request={firstOf((await searchParams).request) ?? 'invalid'} />;
}
