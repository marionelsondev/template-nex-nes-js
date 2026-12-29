import type { Metadata } from 'next';
import { SignUpScreen } from '@/components/auth/sign-up-screen';
import { returnPath } from '@/lib/access';
import { firstOf, type SearchParams } from '@/lib/search-params';

export const metadata: Metadata = { title: 'Criar conta' };

export default async function SignUpPage({ searchParams }: { searchParams: SearchParams }) {
  return <SignUpScreen returnTo={returnPath(firstOf((await searchParams).returnTo))} />;
}
