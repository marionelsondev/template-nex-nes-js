import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LoginScreen } from '@/components/auth/login-screen';
import { appHome, returnPath } from '@/lib/access';
import { firstOf, type SearchParams } from '@/lib/search-params';
import { readAuthOptions, readMe } from '@/lib/session';

export const metadata: Metadata = { title: 'Entrar' };

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const returnTo = returnPath(firstOf(params.returnTo));
  const error = firstOf(params.error);
  // With the API down there is nobody signed in, and the screen still opens.
  const [me, { providers }] = await Promise.all([readMe().catch(() => null), readAuthOptions()]);
  if (me && !me.demo && !error) redirect(returnTo ?? appHome);
  return (
    <LoginScreen
      providers={providers}
      returnTo={returnTo}
      error={error}
      passwordChanged={params.passwordChanged === '1'}
      secondFactor={params.step === 'mfa'}
    />
  );
}
