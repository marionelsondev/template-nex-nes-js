import {
  dateLabel,
  formatMoney,
  formatNumber,
  valueIn,
  valueOf,
  type FieldSummary,
  type FieldValues,
  type RecordField,
  type RecordRef,
  type RecordRow,
  type RecordValue,
} from '../fields';
import { MANUAL, type ListColumn, type TableView } from './columns';
import type { RowPlace } from './places';
import type { ColumnTotal, ListGroup, ListLane, ListSubgroup } from './types';

/**
 * The work of an API, done over rows that are all in the memory of the browser. A list that comes
 * in pages has to be ordered, separated and added up where it is stored.
 */

/** What puts a value in its place among the others. */
function sortKey(field: RecordField, value: RecordValue | undefined): string | number | null {
  if (value === null || value === undefined) return null;
  switch (field.type) {
    case 'money':
      return valueOf(field.type, value).cents;
    case 'boolean':
      return Number(value);
    case 'choice':
      // In the order the options are offered.
      return field.choices?.findIndex(({ id }) => id === value) ?? null;
    case 'record':
      return valueOf(field.type, value).name;
    case 'choices':
      return valueOf(field.type, value)
        .map((id) => field.choices?.find((choice) => choice.id === id)?.label ?? '')
        .join(', ');
    case 'records':
      return valueOf(field.type, value)
        .map(({ name }) => name)
        .join(', ');
    case 'emails':
      return valueOf(field.type, value)[0]?.email ?? null;
    case 'phones':
      return valueOf(field.type, value)[0]?.value ?? null;
    default:
      return value as string | number;
  }
}
const words = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

/** The rows in order. The ones without a value are always at the end. */
export function sortRows(
  rows: readonly RecordRow[],
  fields: readonly RecordField[],
  sort: TableView['sort'],
): RecordRow[] {
  const field = fields.find(({ key }) => key === sort.field);
  if (sort.field === MANUAL || !field) return [...rows];
  const turn = sort.desc ? -1 : 1;
  return rows
    .map((row) => ({ row, key: sortKey(field, valueIn(row, field)) }))
    .sort(({ key: one }, { key: other }) => {
      if (one === null || other === null) return Number(one === null) - Number(other === null);
      if (typeof one === 'number' && typeof other === 'number') return (one - other) * turn;
      return words.compare(String(one), String(other)) * turn;
    })
    .map(({ row }) => row);
}

/** What a column of numbers adds up to, as the type of its field writes it. */
const written = (field: RecordField, value: number, currency: string | undefined): string => {
  if (field.type === 'money')
    return formatMoney({ cents: Math.round(value), currency: currency ?? 'BRL' });
  const text = formatNumber(Math.round(value * 100) / 100);
  return field.type === 'percent' ? `${text}%` : text;
};

function summaryText(
  rows: readonly RecordRow[],
  field: RecordField,
  summary: FieldSummary,
): string {
  if (summary === 'count') return formatNumber(rows.length);
  const values = rows
    .map((row) => valueIn(row, field))
    .filter((value) => value !== null && value !== undefined);
  if (summary === 'unique')
    return formatNumber(new Set(values.map((value) => JSON.stringify(value))).size);
  if (!values.length) return '—';
  if (field.type === 'date' || field.type === 'datetime') {
    const days = (values as string[]).toSorted();
    return dateLabel((summary === 'min' ? days[0]! : days.at(-1)!).slice(0, 10));
  }
  const amounts = field.type === 'money' ? (values as FieldValues['money'][]) : null;
  const currencies = new Set(amounts?.map(({ currency }) => currency));
  // Amounts of different currencies do not add up.
  if (currencies.size > 1) return 'Várias moedas';
  const numbers = amounts ? amounts.map(({ cents }) => cents) : (values as number[]);
  const sum = numbers.reduce((total, number) => total + number, 0);
  const result = {
    sum,
    average: sum / numbers.length,
    min: Math.min(...numbers),
    max: Math.max(...numbers),
  }[summary];
  return written(field, result, [...currencies][0]);
}

/** The result of each column that has a calculation, ready for `summaryTexts`. */
export const summaryTexts = (
  rows: readonly RecordRow[],
  columns: readonly ListColumn[],
  summaries: TableView['summaries'],
): Record<string, string> =>
  Object.fromEntries(
    columns.flatMap(({ key, field }) =>
      summaries[key] ? [[key, summaryText(rows, field, summaries[key])]] : [],
    ),
  );

/** The parts a field separates the rows in: the options of a choice, or the values there are. */
function partsBy(rows: readonly RecordRow[], field: RecordField): ListSubgroup[] {
  const parts = new Map<string, ListSubgroup>();
  const part = (id: string, label: string, record?: RecordRef) => {
    const known = parts.get(id);
    if (known) return known;
    const made: ListSubgroup = { id, label, count: 0, rows: [], ...(record && { record }) };
    parts.set(id, made);
    return made;
  };
  for (const { id, label, isActive } of field.choices ?? [])
    if (isActive !== false) part(id, label);
  const none: ListSubgroup = {
    id: '',
    label: `Sem ${field.label.toLowerCase()}`,
    count: 0,
    rows: [],
  };
  for (const row of rows) {
    // Of several values, the first one says the group.
    const value = [valueIn(row, field)].flat()[0];
    const into = ((): ListSubgroup => {
      if (value === null || value === undefined) return none;
      if (typeof value === 'object') {
        if ('name' in value) return part(value.id, value.name, value);
        if ('cents' in value) return part(String(value.cents), formatMoney(value));
        const text = 'email' in value ? value.email : value.value;
        return part(text, text);
      }
      if (typeof value === 'boolean') return part(String(value), value ? 'Sim' : 'Não');
      if (field.choices)
        return part(
          value as string,
          field.choices.find(({ id }) => id === value)?.label ?? 'Outro',
        );
      if (field.type === 'date') return part(String(value), dateLabel(String(value)));
      return part(String(value), typeof value === 'number' ? formatNumber(value) : value);
    })();
    into.rows.push(row);
    into.count += 1;
  }
  const all = [...parts.values()];
  // Without options that say the order, a row that moves would take its group along.
  if (!field.choices)
    all.sort((one, other) =>
      words.compare(one.record?.name ?? one.id, other.record?.name ?? other.id),
    );
  return [...all, ...(none.count ? [none] : [])];
}

/**
 * The rows as `RecordTable` and `RecordBoard` take them, in the order they came. Without a group,
 * one part with everything.
 */
export function groupRows(
  rows: readonly RecordRow[],
  {
    group = null,
    subgroup = null,
    columns = [],
    summaries = {},
    canCreate = false,
    total = null,
    fields = [],
  }: {
    group?: RecordField | null;
    subgroup?: RecordField | null;
    /** With the calculations of the view, for the end of each group. */
    columns?: readonly ListColumn[];
    summaries?: TableView['summaries'];
    canCreate?: boolean;
    /** Of a board: what each column calculates, and the fields it chooses from. */
    total?: ColumnTotal | null;
    fields?: readonly RecordField[];
  } = {},
): ListGroup[] {
  const totalField = fields.find(({ key }) => key === total?.field);
  const done = <Part extends ListSubgroup>(part: Part): Part => ({
    ...part,
    canCreate,
    summaries: summaryTexts(part.rows, columns, summaries),
  });
  if (!group) return [done({ id: '', label: '', count: rows.length, rows: [...rows] })];
  return partsBy(rows, group).map((part) => ({
    ...done(part),
    ...(total && totalField && { columnTotal: summaryText(part.rows, totalField, total.summary) }),
    ...(subgroup && {
      subgroups: partsBy(part.rows, subgroup)
        .filter(({ count }) => count > 0)
        .map(done),
    }),
  }));
}

/** The lanes that cross a board: the parts of the rows that have something. */
export const lanesOf = (
  rows: readonly RecordRow[],
  field: RecordField,
  canCreate = false,
): ListLane[] =>
  partsBy(rows, field)
    .filter(({ count }) => count > 0)
    .map(({ rows: _, ...lane }) => ({ ...lane, canCreate }));

/**
 * The value a field gets from the group a row was taken to, or made in. Undefined: the group does
 * not say it.
 */
export function groupValue(
  field: RecordField,
  { id, record, rows }: ListSubgroup,
): RecordValue | undefined {
  if (!id) return null;
  if (record) return field.type === 'records' ? [record] : record;
  if (field.type === 'choices') return [id];
  if (field.type === 'boolean') return id === 'true';
  if (field.type === 'choice') return id;
  // Any row of the group has it.
  return rows[0]?.values[field.key];
}

/** The value after a move. Of several values the first one says the group: only it changes. */
function moved(field: RecordField, part: ListSubgroup, now: RecordValue | undefined) {
  const next = groupValue(field, part);
  if (!Array.isArray(now) || !Array.isArray(next)) return next;
  const idOf = (item: unknown) => (typeof item === 'string' ? item : (item as RecordRef).id);
  const kept = now.slice(1).filter((item) => idOf(item) !== idOf(next[0]));
  return [...next, ...kept] as RecordValue;
}

/**
 * All the rows after one was taken to `position` of a place, as `onMoveRow` tells it: with the
 * value of the new group, and between its new neighbours.
 */
export function moveRow(
  rows: readonly RecordRow[],
  id: string,
  { group, sub }: RowPlace,
  position: number,
  fields: { group: RecordField | null; subgroup?: RecordField | null },
): RecordRow[] {
  const row = rows.find((one) => one.id === id);
  if (!row) return [...rows];
  const values = { ...row.values };
  if (fields.group && !group.rows.some((one) => one.id === id))
    values[fields.group.key] = moved(fields.group, group, values[fields.group.key]);
  if (fields.subgroup && sub && !sub.rows.some((one) => one.id === id))
    values[fields.subgroup.key] = moved(fields.subgroup, sub, values[fields.subgroup.key]);
  const others = rows.filter((one) => one.id !== id);
  const beside = (sub ?? group).rows.filter((one) => one.id !== id);
  const before = beside[position];
  const after = beside[position - 1];
  const at = before
    ? others.findIndex((one) => one.id === before.id)
    : after
      ? others.findIndex((one) => one.id === after.id) + 1
      : others.length;
  return others.toSpliced(at, 0, { ...row, values });
}
