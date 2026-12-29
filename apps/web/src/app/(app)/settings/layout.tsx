'use client';

import type { ReactNode } from 'react';
import { useMe } from '@/components/access-context';
import { ReauthenticationProvider } from '@/components/settings/reauthentication';

export default function SettingsLayout({ children }: { children: ReactNode }) {
  const { user } = useMe();
  return <ReauthenticationProvider email={user.email}>{children}</ReauthenticationProvider>;
}
