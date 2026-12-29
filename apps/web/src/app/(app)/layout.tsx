import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { MeProvider } from '@/components/access-context';
import { AppShell } from '@/components/app-shell';
import { loginHref } from '@/lib/access';
import { readMe } from '@/lib/session';

/** The frame says the name of the open screen (`ScreenTitle`). */
export const metadata: Metadata = { title: null };

/**
 * Everything within `(app)` requires a session and an organization. It only chooses the screen: what
 * protects the data is the API, in every request.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const me = await readMe();
  if (!me) redirect(loginHref((await headers()).get('x-path') ?? '/'));
  if (!me.tenant) redirect('/organization/new');
  return (
    <MeProvider me={me}>
      <AppShell>{children}</AppShell>
    </MeProvider>
  );
}
