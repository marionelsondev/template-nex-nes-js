import type { Metadata } from 'next';
import { ForgotPasswordScreen } from '@/components/auth/forgot-password-screen';
import { returnPath } from '@/lib/access';
import { firstOf, type SearchParams } from '@/lib/search-params';

export const metadata: Metadata = { title: 'Esqueceu a senha?' };

export default async function ForgotPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  return <ForgotPasswordScreen returnTo={returnPath(firstOf((await searchParams).returnTo))} />;
}
