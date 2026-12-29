import type { Permissions } from '@app/shared/web';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { NameAvatar } from '@/components/base/name-avatar';
import { navEntries } from '@/components/layout/nav-config';
import { visibleSettings } from '@/components/settings/settings-sections';
import { matches } from '@/lib/matches';
import { groupName, groups } from '@/mock/groups';
import { projects, stageLabels } from '@/mock/projects';
import { records } from '@/mock/records';
import { tasks } from '@/mock/tasks';

export interface SearchEntry {
  href: string;
  icon: ReactNode;
  title: string;
  detail?: string;
}

interface SearchGroup {
  id: string;
  label: string;
  entries: SearchEntry[];
}

/** Of each kind, while there is no page with all of them. */
const LIMIT = 5;

const iconOf = (href: string) => {
  const Icon = navEntries.find((entry) => entry.href === href)!.icon;
  return <Icon aria-hidden="true" />;
};
const avatar = (name: string) => (
  <NameAvatar name={name} className="size-4 rounded-[40%] text-[8px]" />
);
const page = ({ href, label, icon: Icon }: { href: string; label: string; icon: LucideIcon }) => ({
  href,
  icon: <Icon aria-hidden="true" />,
  title: label,
});

/** The records of the example. In a real product this is what the API finds. */
const found: SearchGroup[] = [
  {
    id: 'records',
    label: 'Registros',
    entries: records.map(({ id, name, email, groupId }) => ({
      href: `/records?open=${id}`,
      icon: avatar(name),
      title: name,
      detail: `${email} · ${groupName(groupId)}`,
    })),
  },
  {
    id: 'groups',
    label: 'Grupos',
    entries: groups.map(({ id, name, segment, city }) => ({
      href: `/groups?open=${id}`,
      icon: avatar(name),
      title: name,
      detail: `${segment} · ${city}`,
    })),
  },
  {
    id: 'projects',
    label: 'Quadro',
    entries: projects.map(({ id, name, stage, groupId }) => ({
      href: `/board?open=${id}`,
      icon: iconOf('/board'),
      title: name,
      detail: `${stageLabels[stage]} · ${groupName(groupId)}`,
    })),
  },
  {
    id: 'tasks',
    label: 'Tarefas',
    entries: tasks.map(({ id, title }) => ({
      href: `/tasks?open=${id}`,
      icon: iconOf('/tasks'),
      title,
    })),
  },
];

/** One search for everything: the records, the screens of the menu and the ones of the settings. */
export function searchEntries(query: string, permissions: Permissions | null): SearchGroup[] {
  const text = query.trim();
  const places: SearchGroup[] = [
    { id: 'pages', label: 'Ir para', entries: navEntries.map(page) },
    {
      id: 'settings',
      label: 'Configurações',
      entries: visibleSettings(permissions)
        .flatMap(({ items }) => items)
        .map(page),
    },
  ];
  return (text ? [...found.map(limited), ...places.map(named)] : places).filter(
    ({ entries }) => entries.length > 0,
  );

  function named(group: SearchGroup): SearchGroup {
    return { ...group, entries: group.entries.filter(({ title }) => matches(title, text)) };
  }
  function limited(group: SearchGroup): SearchGroup {
    const entries = group.entries.filter(({ title, detail }) =>
      matches(`${title} ${detail ?? ''}`, text),
    );
    return { ...group, entries: entries.slice(0, LIMIT) };
  }
}
