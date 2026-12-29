import { isoOf } from '@/lib/calendar-date';
import { fold } from '@/lib/matches';
import {
  readNumber,
  resolveDate,
  valueIn,
  valueOf,
  type FieldType,
  type FilterOperator,
  type RecordChoice,
  type RecordField,
  type RecordRef,
  type RecordRow,
} from '../fields';
import { amountText, DEFAULT_CURRENCY, formatMoney } from '../fields/format';

/** One filter that is on. */
export interface FilterRule {
  /** The key of the field. */
  field: string;
  op: FilterOperator;
  /** A text, a number as it was typed, a day (or `start-month`), or the ids of choices, with commas. */
  value: string;
  /** The end of `between`. */
  to?: string;
}

/** Something rows can be filtered by. */
export interface Condition {
  field: string;
  label: string;
  type: FieldType;
  operators: readonly FilterOperator[];
  /** With them, the value is chosen and not written. */
  choices?: readonly RecordChoice[];
  currency?: string;
}

/** The choice of a rule for the records that have nothing in the field. */
export const NO_VALUE = '(none)';

const text: FilterOperator[] = [
  'contains',
  'notContains',
  'equals',
  'notEquals',
  'in',
  'startsWith',
  'endsWith',
  'containsAny',
  'exists',
  'missing',
];
const number: FilterOperator[] = ['equals', 'notEquals', 'greater', 'less', 'exists', 'missing'];
const date: FilterOperator[] = [
  'on',
  'after',
  'since',
  'before',
  'until',
  'between',
  'exists',
  'missing',
];

export const numeric: FieldType[] = ['number', 'percent', 'money', 'rating'];

function operatorsOf({ type }: RecordField, choices: unknown): FilterOperator[] {
  if (type === 'boolean') return ['equals', 'notEquals'];
  if (choices) return ['in', 'notIn', 'exists', 'missing'];
  if (numeric.includes(type)) return number;
  return type === 'date' || type === 'datetime' ? date : text;
}

/** The records a link has in these rows, by name. */
function linkedIn(rows: readonly RecordRow[], field: RecordField): RecordChoice[] {
  const found = new Map<string, string>();
  for (const row of rows)
    for (const ref of [valueIn(row, field) ?? []].flat() as RecordRef[])
      found.set(ref.id, ref.name);
  return [...found]
    .map(([id, label]) => ({ id, label }))
    .sort((one, other) => one.label.localeCompare(other.label, 'pt-BR'));
}

/**
 * What these fields can be filtered by. A link to records offers its `choices` or, without them,
 * the records the rows have.
 */
export const conditionsOf = (
  fields: readonly RecordField[],
  rows: readonly RecordRow[] = [],
): Condition[] =>
  fields.flatMap((field) => {
    const { key, label, type, currency } = field;
    if (field.render && !field.operators) return [];
    const link = type === 'record' || type === 'records';
    const known = field.choices ?? (link ? linkedIn(rows, field) : undefined);
    const choices =
      type === 'boolean'
        ? [
            { id: 'true', label: 'Sim' },
            { id: 'false', label: 'Não' },
          ]
        : known && (field.required ? known : [...known, { id: NO_VALUE, label: 'Vazio' }]);
    const operators = field.operators ?? operatorsOf(field, choices);
    if (!operators.length) return [];
    return [
      {
        field: key,
        label,
        type,
        operators,
        ...(choices && { choices }),
        ...(currency && { currency }),
      },
    ];
  });

const names: Record<FilterOperator, string> = {
  equals: 'Igual a',
  notEquals: 'Diferente de',
  in: 'Em',
  notIn: 'Não está em',
  contains: 'Contém',
  notContains: 'Não contém',
  startsWith: 'Começa com',
  endsWith: 'Termina com',
  containsAny: 'Contém algum de',
  exists: 'Existe',
  missing: 'Não existe',
  on: 'Exatamente em',
  after: 'Depois de',
  since: 'Em ou após',
  before: 'Antes de',
  until: 'Em ou antes de',
  between: 'Entre',
  greater: 'Maior que',
  less: 'Menor que',
};

/** How the value is given: chosen from a list, on the calendar, or written. */
export function valueKind({ type, choices }: Condition): 'choice' | 'date' | 'text' {
  if (choices) return 'choice';
  return type === 'date' || type === 'datetime' ? 'date' : 'text';
}
export function operatorName(op: FilterOperator, condition: Condition): string {
  if (condition.choices && op === 'in') return 'Inclui';
  if (condition.choices && op === 'notIn') return 'Não inclui';
  return names[op];
}

/** These say everything by themselves. */
export const noFilterValue = (op: FilterOperator) => op === 'exists' || op === 'missing';

/** Still without a value: it filters nothing. */
export const isUnfinished = ({ op, value, to }: FilterRule) =>
  !noFilterValue(op) && (!value.trim() || (op === 'between' && !to));

export const newRule = ({ field, operators }: Condition): FilterRule => ({
  field,
  op: operators[0]!,
  value: '',
});

export const ruleValues = (value: string): string[] =>
  value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

/** The same condition with another operator, and what of its value still says something. */
export function withOperator(
  { field, op: before, value }: FilterRule,
  op: FilterOperator,
  { choices }: Condition,
): FilterRule {
  if (noFilterValue(op) || noFilterValue(before)) return { field, op, value: '' };
  if (!choices || op === 'in' || op === 'notIn') return { field, op, value };
  return { field, op, value: ruleValues(value)[0] ?? '' };
}

/** The amount of a rule in the field where it is typed: "12.345,67". */
export function ruleAmount(value: string): string {
  const amount = readNumber(value);
  return amount === null ? value : amountText(Math.round(amount * 100));
}
/** The same amount as money is written everywhere: "R$ 12.345,67". */
export function ruleMoney(value: string, currency = DEFAULT_CURRENCY): string {
  const amount = readNumber(value);
  return amount === null ? value : formatMoney({ cents: Math.round(amount * 100), currency });
}

// --- The rows that pass ----------------------------------------------------------------------------

/** The amount a rule compares with. */
function numberOf(field: RecordField, row: RecordRow): number | null {
  const value = valueIn(row, field);
  if (value === null || value === undefined) return null;
  return field.type === 'money' ? valueOf(field.type, value).cents / 100 : Number(value);
}

/** The days, the ids or, `asText`, what is read on the screen. Empty: the field has nothing. */
function heldBy(row: RecordRow, field: RecordField, asText: boolean): string[] {
  const value = valueIn(row, field);
  if (field.type === 'boolean') return [String(value === true)];
  if (value === null || value === undefined || value === '') return [];
  if (field.type === 'datetime') return [isoOf(new Date(valueOf(field.type, value)))];
  return [value].flat().map((one) => {
    if (typeof one !== 'object') {
      const label = field.choices?.find(({ id }) => id === one)?.label;
      return asText ? fold(label ?? String(one)) : String(one);
    }
    if ('name' in one) return asText ? fold(one.name) : one.id;
    if ('email' in one) return fold(one.email);
    return fold('value' in one ? one.value : formatMoney(one));
  });
}

const chosen: FieldType[] = ['choice', 'choices', 'record', 'records', 'boolean'];
const written: FilterOperator[] = [
  'contains',
  'notContains',
  'startsWith',
  'endsWith',
  'containsAny',
];

function passesNumber(held: number | null, op: FilterOperator, value: string): boolean {
  const asked = readNumber(value);
  if (op === 'notEquals') return held !== asked;
  if (held === null || asked === null) return false;
  return op === 'greater' ? held > asked : op === 'less' ? held < asked : held === asked;
}

function passes(row: RecordRow, field: RecordField, rule: FilterRule, today?: string): boolean {
  const { op, value } = rule;
  // An id is compared as it is; what people write, without accents.
  const asText = !chosen.includes(field.type) || written.includes(op);
  const read = (text: string) => (asText ? fold(text.trim()) : text);
  const held = heldBy(row, field, asText);
  const one = read(value);
  const isIn = () => {
    const asked = ruleValues(value).map(read);
    return held.length ? held.some((item) => asked.includes(item)) : asked.includes(NO_VALUE);
  };
  const day = resolveDate(value, today);
  switch (op) {
    case 'exists':
      return held.length > 0;
    case 'missing':
      return !held.length;
    case 'greater':
    case 'less':
      return passesNumber(numberOf(field, row), op, value);
    case 'equals':
    case 'notEquals':
      if (numeric.includes(field.type)) return passesNumber(numberOf(field, row), op, value);
      return held.includes(one) === (op === 'equals');
    case 'in':
      return isIn();
    case 'notIn':
      return !isIn();
    case 'contains':
      return held.some((item) => item.includes(one));
    case 'notContains':
      return !held.some((item) => item.includes(one));
    case 'startsWith':
      return held.some((item) => item.startsWith(one));
    case 'endsWith':
      return held.some((item) => item.endsWith(one));
    case 'containsAny':
      return ruleValues(value).some((part) => held.some((item) => item.includes(fold(part))));
    case 'on':
      return held.some((item) => item === day);
    case 'after':
      return held.some((item) => item > day);
    case 'since':
      return held.some((item) => item >= day);
    case 'before':
      return held.some((item) => item < day);
    case 'until':
      return held.some((item) => item <= day);
    case 'between': {
      const end = resolveDate(rule.to!, today);
      return held.some((item) => item >= day && item <= end);
    }
  }
}

/**
 * The rows that pass all the rules. A rule still without a value, or about a field that is gone,
 * filters nothing. `today` is given by who tests.
 */
export function applyFilters(
  rows: readonly RecordRow[],
  fields: readonly RecordField[],
  rules: readonly FilterRule[],
  today?: string,
): RecordRow[] {
  const counted = rules.flatMap((rule) => {
    const field = fields.find(({ key }) => key === rule.field);
    return field && !isUnfinished(rule) ? [{ field, rule }] : [];
  });
  return rows.filter((row) => counted.every(({ field, rule }) => passes(row, field, rule, today)));
}
