import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { NewOrganizationScreen } from '@/components/auth/new-organization-screen';
import { loginHref } from '@/lib/access';
import { readMe } from '@/lib/session';

export const metadata: Metadata = { title: 'Nova organização' };

export default async function NewOrganizationPage() {
  const me = await readMe();
  if (!me || me.demo) redirect(loginHref('/organization/new'));
  return <NewOrganizationScreen me={me} />;
}
