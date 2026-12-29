import type { FieldType, RecordField, RecordRow, RecordValue } from './types';
import type { Tone } from './tones';

/** The fields and rows the tests of the table, of the board and of the filters are about. */

const choice = (id: string, label: string, color: Tone) => ({ id, label, color });
const field = (key: string, label: string, type: FieldType, more: Partial<RecordField> = {}) => ({
  key,
  label,
  type,
  ...more,
});
export const people = [
  { id: 'p1', name: 'Pessoa Exemplo' },
  { id: 'p2', name: 'Outra Pessoa' },
];
const lookup = (text: string) =>
  Promise.resolve({
    items: people.filter(({ name }) => name.toLowerCase().includes(text.toLowerCase())),
  });

export const fields: RecordField[] = [
  field('name', 'Nome', 'text', { required: true }),
  field('status', 'Situação', 'choice', {
    choices: [
      choice('open', 'Aberto', 'blue'),
      choice('doing', 'Em andamento', 'orange'),
      choice('done', 'Concluído', 'green'),
    ],
  }),
  field('tags', 'Etiquetas', 'choices', {
    choices: [choice('web', 'Site', 'purple'), choice('app', 'Aplicativo', 'red')],
  }),
  field('budget', 'Orçamento', 'money'),
  field('hours', 'Horas', 'number'),
  field('start', 'Início', 'date'),
  field('owner', 'Responsável', 'record', { lookup, look: 'plain' }),
  field('active', 'Ativo', 'boolean'),
  field('stars', 'Nota', 'rating'),
  field('email', 'E-mail', 'email'),
  field('phone', 'Telefone', 'phone'),
  field('site', 'Site', 'link'),
];
export const fieldOf = (key: string) => fields.find((one) => one.key === key)!;

const row = (id: string, name: string, values: Record<string, RecordValue>): RecordRow => ({
  id,
  name,
  values,
});
const brl = (cents: number) => ({ cents, currency: 'BRL' });

export const rows: RecordRow[] = [
  row('a', 'Projeto Aurora', {
    status: 'open',
    tags: ['web', 'app'],
    budget: brl(150_000),
    hours: 40,
    start: '2027-01-05',
    owner: people[0]!,
    active: true,
    stars: 4,
    email: 'aurora@example.com',
    phone: '(11) 90000-0001',
    site: 'https://example.com/aurora',
  }),
  row('b', 'Projeto Brisa', {
    status: 'doing',
    tags: ['app'],
    budget: brl(98_050),
    hours: 12.5,
    start: '2026-12-28',
    owner: people[1]!,
    active: false,
  }),
  row('c', 'Projeto Cais', { status: 'open', hours: 7, start: '2026-11-30', stars: 2 }),
  row('d', 'Ação Delta', { budget: brl(20_000) }),
];
