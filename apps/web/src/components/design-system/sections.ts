import {
  Accessibility,
  AppWindow,
  Bell,
  BoxSelect,
  Calendar,
  ChartColumn,
  CaseSensitive,
  Columns3,
  Compass,
  Filter,
  Frame,
  KeyRound,
  LayoutTemplate,
  ListChecks,
  ListTree,
  Menu,
  MousePointerClick,
  Palette,
  PencilLine,
  Ruler,
  Shapes,
  SlidersHorizontal,
  Smartphone,
  SquareRoundCorner,
  SquareStack,
  Table2,
  TextCursorInput,
  Users,
  Wind,
  type LucideIcon,
} from 'lucide-react';

/** The index of the page, in the order of the page. The key is the anchor. */
export const sections = {
  principios: { group: 'Fundamentos', label: 'Princípios', icon: Compass },
  cores: { group: 'Fundamentos', label: 'Cores', icon: Palette },
  contraste: { group: 'Fundamentos', label: 'Contraste', icon: Accessibility },
  tipografia: { group: 'Fundamentos', label: 'Tipografia', icon: CaseSensitive },
  espacamentos: { group: 'Fundamentos', label: 'Espaços e alturas', icon: Ruler },
  cantos: { group: 'Fundamentos', label: 'Cantos', icon: SquareRoundCorner },
  sombras: { group: 'Fundamentos', label: 'Sombras e foco', icon: SquareStack },
  movimento: { group: 'Fundamentos', label: 'Movimento', icon: Wind },
  larguras: { group: 'Fundamentos', label: 'Larguras de tela', icon: Smartphone },
  icones: { group: 'Fundamentos', label: 'Ícones', icon: Shapes },
  botoes: { group: 'Componentes base', label: 'Botões e selos', icon: MousePointerClick },
  campos: { group: 'Componentes base', label: 'Campos', icon: TextCursorInput },
  escolhas: { group: 'Componentes base', label: 'Escolhas', icon: BoxSelect },
  datas: { group: 'Componentes base', label: 'Datas', icon: Calendar },
  avisos: { group: 'Componentes base', label: 'Avisos e espera', icon: Bell },
  janelas: { group: 'Componentes base', label: 'Janelas', icon: AppWindow },
  menus: { group: 'Componentes base', label: 'Menus e balões', icon: Menu },
  tabela: { group: 'Componentes base', label: 'Tabela simples', icon: Table2 },
  pessoas: { group: 'Componentes personalizados', label: 'Pessoas e textos', icon: Users },
  estrutura: { group: 'Componentes personalizados', label: 'Estrutura', icon: LayoutTemplate },
  registros: { group: 'Componentes personalizados', label: 'Tabela de registros', icon: ListTree },
  quadro: { group: 'Componentes personalizados', label: 'Quadro', icon: Columns3 },
  filtros: { group: 'Componentes personalizados', label: 'Filtros', icon: Filter },
  valores: {
    group: 'Componentes personalizados',
    label: 'Campos do registro',
    icon: SlidersHorizontal,
  },
  editor: { group: 'Componentes personalizados', label: 'Editor de texto', icon: PencilLine },
  graficos: { group: 'Componentes personalizados', label: 'Números e gráficos', icon: ChartColumn },
  telas: { group: 'Componentes personalizados', label: 'Tarefas e mensagens', icon: ListChecks },
  acesso: { group: 'Componentes personalizados', label: 'Acesso', icon: KeyRound },
  ajustes: { group: 'Componentes personalizados', label: 'Configurações', icon: Frame },
} satisfies Record<string, { group: string; label: string; icon: LucideIcon }>;

export type SectionId = keyof typeof sections;

const entries = Object.entries(sections) as [SectionId, (typeof sections)[SectionId]][];

export const sectionGroups = [...new Set(entries.map(([, { group }]) => group))].map((name) => ({
  name,
  items: entries.filter(([, { group }]) => group === name).map(([id, item]) => ({ id, ...item })),
}));
export const sectionIds = entries.map(([id]) => id);
