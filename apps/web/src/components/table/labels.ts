import type { FieldSummary, FieldType } from '../fields';

const types: Record<FieldType, string> = {
  text: 'Texto',
  longText: 'Texto',
  number: 'Número',
  rating: 'Número',
  percent: 'Porcentagem',
  money: 'Dinheiro',
  boolean: 'Sim ou não',
  date: 'Data',
  datetime: 'Data',
  time: 'Hora',
  link: 'Endereço da web',
  email: 'E-mail',
  emails: 'E-mail',
  phone: 'Telefone',
  phones: 'Telefone',
  location: 'Local',
  choice: 'Uma opção',
  choices: 'Várias opções',
  record: 'Relação',
  records: 'Relação',
};
export const typeName = (type: FieldType): string => types[type];

/** The name in the menu, and the short one beside the result. */
export const summaryNames: Record<FieldSummary, { name: string; short: string }> = {
  count: { name: 'Quantidade de linhas', short: 'linhas' },
  unique: { name: 'Valores diferentes', short: 'difer.' },
  sum: { name: 'Soma', short: 'soma' },
  average: { name: 'Média', short: 'média' },
  min: { name: 'Menor valor', short: 'mín.' },
  max: { name: 'Maior valor', short: 'máx.' },
};
