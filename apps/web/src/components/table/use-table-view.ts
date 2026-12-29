import { useMemo, useState } from 'react';
import type { RecordField } from '../fields';
import { columnsOf, duplicateColumn, withoutGone, type TableView } from './columns';
import type { RecordTableProps } from './types';

type ViewProps = Pick<
  RecordTableProps,
  | 'columns'
  | 'widths'
  | 'sort'
  | 'summaries'
  | 'onWidth'
  | 'onMove'
  | 'onRename'
  | 'onDuplicate'
  | 'onHide'
  | 'onSort'
  | 'onSummary'
>;

/**
 * How a table is shown, kept while the screen is open: the columns, their names, widths and
 * calculations, and the order. `tableProps` go to `RecordTable`; `change` is for the other menus.
 */
export function useTableView(fields: readonly RecordField[], start: Partial<TableView> = {}) {
  const [view, setView] = useState<TableView>(() => ({
    visible: fields.map(({ key }) => key),
    labels: {},
    widths: {},
    summaries: {},
    sort: { field: 'name', desc: false },
    ...start,
  }));
  const change = (set: Partial<TableView>) =>
    setView((now) => ({ ...now, ...withoutGone(now, set) }));
  const { visible, labels } = view;
  const columns = useMemo(() => columnsOf({ visible, labels }, fields), [visible, labels, fields]);

  const tableProps: ViewProps = {
    columns,
    widths: view.widths,
    sort: view.sort,
    summaries: view.summaries,
    onWidth: (key, width) => change({ widths: { ...view.widths, [key]: width } }),
    onMove: (keys) => change({ visible: keys }),
    onRename: (key, label) => {
      const { [key]: _, ...others } = labels;
      const name = label.trim();
      change({ labels: name ? { ...others, [key]: name } : others });
    },
    onDuplicate: (key) => change(duplicateColumn(view, key)),
    onHide: (key) => change({ visible: visible.filter((other) => other !== key) }),
    onSort: (field, desc) => change({ sort: { field, desc } }),
    onSummary: (key, summary) => {
      const { [key]: _, ...others } = view.summaries;
      change({ summaries: summary ? { ...others, [key]: summary } : others });
    },
  };
  return { view, change, columns, tableProps };
}
