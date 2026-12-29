'use client';

import type { Permissions } from '@app/shared/web';
import type { ReactNode } from 'react';
import { useMe } from '@/components/access-context';
import { Notice } from '@/components/base/notice';
import { PageActionsSlot, usePageTrail } from '@/components/layout/page-trail';
import { SignInNotice } from '@/components/settings/sign-in-notice';

/** Flag of `permissions` of `/api/me` that shows a screen: the interface never looks at the role. */
export type SettingsPermission = Exclude<keyof Permissions, 'assignableRoles'>;

/**
 * The frame of each page of the settings, beside their menu: title, the main action (`PageActions`,
 * from within) and the content (`SettingsGroup`). The content is only drawn for who may see it, so
 * nothing is asked to the API in the demonstration nor without permission.
 */
export function SettingsPage({
  title,
  requires,
  children,
}: {
  title: string;
  requires?: SettingsPermission;
  children: ReactNode;
}) {
  const { demo, permissions } = useMe();
  usePageTrail([{ label: 'Configurações', href: '/settings' }, { label: title }]);
  const allowed = !requires || permissions?.[requires];
  return (
    <div className="settings-page">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4">
        <h1>{title}</h1>
        <PageActionsSlot />
      </header>
      {demo ? (
        <SignInNotice />
      ) : allowed ? (
        children
      ) : (
        <Notice tone="error" title="Sem acesso a esta tela">
          Só proprietários e administradores veem esta página.
        </Notice>
      )}
    </div>
  );
}
