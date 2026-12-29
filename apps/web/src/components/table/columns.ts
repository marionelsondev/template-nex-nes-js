import type { FieldSummary, RecordField } from '../fields';

/** How a table is shown. All of it is data, to be kept wherever the caller keeps things. */
export interface TableView {
  /** The columns that are on, in order, by their keys. The name may be left out: it is always first. */
  visible: string[];
  /** By the key of the column. */
  labels: Record<string, string>;
  widths: Record<string, number>;
  summaries: Record<string, FieldSummary>;
  /** `field` is the key of a field, or `MANUAL`. */
  sort: { field: string; desc: boolean };
}
/** The order the rows were given by hand. */
export const MANUAL = 'manual';

/** The key of the field of a column: a copy of a column is the field with `#2`, `#3`... */
const columnField = (key: string) => key.replace(/#\d+$/, '');

/** A column of a view: a field, or a copy of one (`value#2`), with the name it has in this view. */
export interface ListColumn {
  key: string;
  label: string;
  /** With its own name, and the key its value has in the row. */
  field: RecordField;
}

const NAME = 'name';

/** The columns on, in order. The name is always there, and always the first one. */
export function columnsOf(
  { visible, labels }: Pick<TableView, 'visible' | 'labels'>,
  fields: readonly RecordField[],
): ListColumn[] {
  const known = new Map(fields.map((field) => [field.key, field]));
  return [NAME, ...visible.filter((key) => key !== NAME)].flatMap((key) => {
    const field = known.get(columnField(key));
    return field ? [{ key, field, label: labels[key] ?? field.label }] : [];
  });
}

/** The key of one more column of a field: itself, or a copy when it is already there. */
export function newColumn(visible: readonly string[], field: string): string {
  let key = field;
  for (let copy = 2; visible.includes(key) || key === NAME; copy++) key = `${field}#${copy}`;
  return key;
}

/** A copy to the right of the column, with its name, its summary and its width. */
export function duplicateColumn(tab: TableView, key: string): Partial<TableView> {
  const visible = [NAME, ...tab.visible.filter((one) => one !== NAME)];
  const copy = newColumn(visible, columnField(key));
  const too = <T>(all: Record<string, T>) => (key in all ? { ...all, [copy]: all[key]! } : all);
  return {
    visible: visible.toSpliced(visible.indexOf(key) + 1, 0, copy),
    labels: too(tab.labels),
    summaries: too(tab.summaries),
    widths: too(tab.widths),
  };
}

/** What was given to a column leaves with it: a new copy does not find the name of an old one. */
export function withoutGone(tab: TableView, set: Partial<TableView>): Partial<TableView> {
  const { visible } = set;
  if (!visible) return set;
  const stays = (key: string) => key === NAME || visible.includes(key);
  const kept = <T>(all: Record<string, T>) =>
    Object.fromEntries(Object.entries(all).filter(([key]) => stays(key)));
  return {
    ...set,
    labels: kept(set.labels ?? tab.labels),
    summaries: kept(set.summaries ?? tab.summaries),
    widths: kept(set.widths ?? tab.widths),
  };
}
