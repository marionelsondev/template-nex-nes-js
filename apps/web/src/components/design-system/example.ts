import type { Me } from '@/lib/access';
import type {
  FieldType,
  RecordChoice,
  RecordField,
  RecordRow,
  RecordValue,
} from '@/components/fields';

/** The people and projects of the samples. All of it is fictitious. */

/** The day the samples of dates start with: the same in the HTML of the server and in the browser. */
export const DAY = '2027-01-15';

export const exampleMe: Me = {
  demo: true,
  user: { id: 'exemplo', name: 'Pessoa Exemplo', email: 'pessoa@example.com' },
  tenant: { id: 'exemplo', name: 'Organização Exemplo', requireMfa: false, role: 'owner' },
  tenants: [{ id: 'exemplo', name: 'Organização Exemplo', role: 'owner' }],
  permissions: {
    canManageTenant: true,
    canManageMembers: true,
    canManageApps: true,
    assignableRoles: ['owner', 'admin', 'member'],
  },
};

export const people = [
  { id: 'p1', name: 'Pessoa Exemplo', detail: 'pessoa@example.com' },
  { id: 'p2', name: 'Bruno Modelo', detail: 'bruno@example.com' },
  { id: 'p3', name: 'Carla Amostra', detail: 'carla@example.com' },
];
const lookup = (text: string) => {
  const items = people.filter(({ name }) => name.toLowerCase().includes(text.toLowerCase()));
  return Promise.resolve({ items, total: items.length });
};

export const stages: RecordChoice[] = [
  { id: 'planned', label: 'Planejado', color: 'slate', icon: 'circle' },
  { id: 'doing', label: 'Em andamento', color: 'blue', icon: 'circle-dot' },
  { id: 'review', label: 'Em revisão', color: 'yellow', icon: 'flag' },
  { id: 'done', label: 'Concluído', color: 'green', icon: 'check' },
];
export const tags: RecordChoice[] = [
  { id: 'site', label: 'Site', color: 'purple' },
  { id: 'app', label: 'Aplicativo', color: 'cyan' },
  { id: 'interno', label: 'Interno', color: 'orange' },
];

const field = (
  key: string,
  label: string,
  type: FieldType,
  more: Partial<RecordField> = {},
): RecordField => ({ key, label, type, ...more });

/** One field of each type. */
export const fields: RecordField[] = [
  field('name', 'Nome', 'text', { required: true }),
  field('stage', 'Etapa', 'choice', { choices: stages }),
  field('tags', 'Etiquetas', 'choices', { choices: tags }),
  field('budget', 'Orçamento', 'money'),
  field('hours', 'Horas', 'number'),
  field('progress', 'Progresso', 'percent'),
  field('due', 'Entrega', 'date'),
  field('meeting', 'Reunião', 'datetime'),
  field('time', 'Horário', 'time'),
  field('owner', 'Responsável', 'record', { lookup, look: 'plain' }),
  field('team', 'Equipe', 'records', { lookup }),
  field('rating', 'Nota', 'rating'),
  field('active', 'Ativo', 'boolean'),
  field('email', 'E-mail', 'email'),
  field('emails', 'Outros e-mails', 'emails'),
  field('phone', 'Telefone', 'phone'),
  field('phones', 'Outros telefones', 'phones'),
  field('link', 'Site', 'link'),
  field('place', 'Local', 'location'),
  field('about', 'Descrição', 'longText'),
];
export const fieldOf = (key: string) => fields.find((one) => one.key === key)!;
export const tableFields = ['name', 'stage', 'owner', 'budget', 'due', 'tags'].map(fieldOf);

const row = (
  id: string,
  name: string,
  values: Record<string, RecordValue>,
  highlights?: string[],
): RecordRow => ({ id, name, values, ...(highlights && { highlights }) });
const brl = (cents: number) => ({ cents, currency: 'BRL' });

export const rows: RecordRow[] = [
  row(
    'aurora',
    'Projeto Aurora',
    {
      stage: 'doing',
      tags: ['site', 'app'],
      budget: brl(1_250_000),
      hours: 40,
      progress: 65,
      due: '2027-01-15',
      meeting: '2027-01-05T14:30:00',
      time: '09:00',
      owner: people[0]!,
      team: [people[1]!, people[2]!],
      rating: 4,
      active: true,
      email: 'aurora@example.com',
      emails: [{ email: 'equipe@example.com', label: 'Equipe', isPrimary: true }],
      phone: '(11) 90000-0001',
      phones: [{ value: '(11) 90000-0002', label: 'Recepção', isPrimary: true, isValid: true }],
      link: 'https://example.com/aurora',
      place: 'São Paulo',
      about: 'Novo site da Organização Exemplo.',
    },
    ['late'],
  ),
  row('bussola', 'Projeto Bússola', {
    stage: 'planned',
    tags: ['interno'],
    budget: brl(480_000),
    due: '2027-02-10',
    owner: people[1]!,
  }),
  row('colina', 'Projeto Colina', {
    stage: 'review',
    tags: ['app'],
    budget: brl(960_050),
    due: '2026-12-30',
    owner: people[2]!,
  }),
  row('delta', 'Projeto Delta', { stage: 'doing', budget: brl(150_000), owner: people[0]! }),
  row('estrela', 'Projeto Estrela', {
    stage: 'done',
    tags: ['site'],
    budget: brl(720_000),
    due: '2026-11-20',
    owner: people[1]!,
  }),
];
