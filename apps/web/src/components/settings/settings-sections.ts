import type { Permissions } from '@app/shared/web';
import { AppWindow, KeyRound, Settings2, UserRound, Users, type LucideIcon } from 'lucide-react';
import type { SettingsPermission } from './settings-page';

interface SettingsSection {
  href: string;
  label: string;
  icon: LucideIcon;
  requires?: SettingsPermission;
}

/** The screens of the settings, in the order of the menu. A new one gains a line here. */
const settingsGroups: { name: string; items: SettingsSection[] }[] = [
  {
    name: 'Espaço de trabalho',
    items: [
      {
        href: '/settings/organization',
        label: 'Geral',
        icon: Settings2,
        requires: 'canManageTenant',
      },
      // Everyone sees who is in the organization, and may leave it.
      { href: '/settings/members', label: 'Usuários', icon: Users },
    ],
  },
  {
    name: 'Conta',
    items: [
      { href: '/settings', label: 'Perfil', icon: UserRound },
      { href: '/settings/security', label: 'Segurança', icon: KeyRound },
    ],
  },
  {
    name: 'Conexões',
    items: [
      { href: '/settings/apps', label: 'Aplicativos', icon: AppWindow, requires: 'canManageApps' },
    ],
  },
];

/** What this person may open. */
export const visibleSettings = (permissions: Permissions | null) =>
  settingsGroups
    .map(({ name, items }) => ({
      name,
      items: items.filter(({ requires }) => !requires || permissions?.[requires]),
    }))
    .filter(({ items }) => items.length > 0);
