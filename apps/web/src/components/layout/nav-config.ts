import {
  Building2,
  ChartColumn,
  Columns3,
  House,
  Inbox,
  Palette,
  Settings,
  SquareCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';

interface NavEntry {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** The side menu. A new screen gains a line here. */
export const navSections: { label: string; items: NavEntry[] }[] = [
  {
    label: 'Principal',
    items: [
      { href: '/home', label: 'Início', icon: House },
      { href: '/board', label: 'Quadro', icon: Columns3 },
      { href: '/inbox', label: 'Inbox', icon: Inbox },
      { href: '/tasks', label: 'Tarefas', icon: SquareCheck },
      { href: '/records', label: 'Registros', icon: Users },
      { href: '/groups', label: 'Grupos', icon: Building2 },
      { href: '/insights', label: 'Insights', icon: ChartColumn },
    ],
  },
  {
    label: 'Gestão',
    items: [
      { href: '/design-system', label: 'Design system', icon: Palette },
      { href: '/settings', label: 'Configurações', icon: Settings },
    ],
  },
];

export const navEntries = navSections.flatMap(({ items }) => items);

export const isNavActive = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);
