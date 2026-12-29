'use client';

import { useEffect, useImperativeHandle, useMemo, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { useStable } from '@/lib/use-stable';
import { cn } from '@/lib/utils';
import { canChange, summariesOf } from '../fields';
import { EmptyResult } from './empty-result';
import { tableLines, type TableCard } from './lines';
import { NewRow } from './new-row';
import { keyOf, placeKey, rowsIn, placesOf, type RowPlace } from './places';
import { TableFoot } from './table-foot';
import { TableHeader } from './table-header';
import { Line, PendingRow } from './table-lines';
import type { RecordTableProps, TableActions } from './types';
import { FOOT_LINE, HEAD_LINE, NAME_COLUMN, useGridFocus } from './use-grid-focus';
import { still, useRowOrder } from './use-row-order';
import { useRowSelection } from './use-row-selection';
import { useVisibleLines } from './use-visible-lines';
import { useTouch } from './use-touch';
import { columnEdges, columnsBetween, widthVariables } from './use-widths';

/** A column that was just added is shown, wherever the table was scrolled to. */
function useNewColumn(
  root: RefObject<HTMLElement | null>,
  { view, columns, widths }: Pick<RecordTableProps, 'view' | 'columns' | 'widths'>,
) {
  const before = useRef({ view, keys: columns.map(({ key }) => key) });
  useEffect(() => {
    const last = before.current;
    const keys = columns.map(({ key }) => key);
    before.current = { view, keys };
    const added = keys.filter((key) => !last.keys.includes(key));
    const table = root.current;
    if (!table || last.view !== view || added.length !== 1 || keys.length !== last.keys.length + 1)
      return;
    const position = keys.indexOf(added[0]!) + 1;
    const { left, right } = columnEdges(columns, widths, position);
    const pinned = columnEdges(columns, widths, NAME_COLUMN).right;
    // The last one shows whole, with what is after it: the button that adds.
    const end = position === keys.length ? table.scrollWidth : right;
    if (right > table.scrollLeft + table.clientWidth || position === keys.length)
      table.scrollTo?.({ left: end - table.clientWidth });
    else if (left < table.scrollLeft + pinned) table.scrollTo?.({ left: left - pinned });
  }, [root, view, columns, widths]);
}

/** The table of records. What it needs and how it takes its height: `RecordTableProps`. */
export function RecordTable(props: RecordTableProps) {
  const {
    ref,
    words,
    similar,
    group,
    subgroup = null,
    sort,
    summaries,
    selected,
    loading = false,
  } = props;
  const grouped = group !== null;
  const moves = (props.onMoveRow && props.moves) || still;
  const order = useRowOrder(props.groups, moves, props.onMoveRow);
  const groups = order.ordered;
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  /** Where a record is being made: its group, its subgroup, and the key of both. */
  const [adding, setAdding] = useState<{ key: string; group: string; sub?: string } | null>(null);
  /** The order of the columns while one is dragged. */
  const [columnOrder, setColumnOrder] = useState<string[] | null>(null);
  const columns = useMemo(
    () =>
      columnOrder
        ? columnOrder.flatMap((key) => props.columns.find((column) => column.key === key) ?? [])
        : props.columns,
    [columnOrder, props.columns],
  );

  const summed = columns.some(({ key }) => summaries[key]);
  const touch = useTouch();
  const { lines, cards, height } = useMemo(
    () =>
      tableLines(loading ? [] : groups, {
        grouped,
        folded,
        adding: adding?.key ?? null,
        summed,
        touch,
      }),
    [loading, groups, grouped, folded, adding, summed, touch],
  );
  const canAdd = !loading && !grouped && groups.some(({ canCreate }) => canCreate);
  const hasFoot = canAdd || columns.some(({ field }) => summariesOf(field).length > 0);
  const { toggle, extend } = useRowSelection(lines, selected, props.onSelect);
  const unfold = (...keys: string[]) => {
    if (keys.some((key) => folded.has(key)))
      setFolded(new Set([...folded].filter((other) => !keys.includes(other))));
  };
  const grid = useGridFocus(lines, columns.length, hasFoot, toggle, extend, (line, by) => {
    const next = order.step(lines, line, by);
    if (!next) return null;
    unfold(next.place.group.id, keyOf(next.place));
    return next.line;
  });
  const { root, stop } = grid;
  const { visible, behind, across, measure } = useVisibleLines(
    root,
    lines,
    cards,
    stop.line,
    props.onMore,
  );
  const shown = columnsBetween(columns, props.widths, ...across);
  useNewColumn(root, props);

  const moved = (key: string, to: number) =>
    columns
      .map((column) => column.key)
      .filter((other) => other !== key)
      .toSpliced(to, 0, key);

  const rows = useMemo(() => placesOf(groups).flatMap(rowsIn), [groups]);
  const allSelected = rows.length > 0 && rows.every(({ id }) => selected.has(id));

  const actions = useStable<TableActions>({
    onOpen: (row) => props.onOpen?.(row),
    onSave: props.onSave,
    onWidth: props.onWidth,
    onRename: props.onRename,
    onDuplicate: props.onDuplicate,
    onHide: props.onHide,
    onSort: props.onSort,
    onSummary: props.onSummary,
    onFilter: (field) => props.onFilter?.(field),
    selectAll: () => props.onSelect(new Set(allSelected ? [] : rows.map(({ id }) => id))),
    move: (key, to) => props.onMove(moved(key, to)),
    drag: (key, to) => setColumnOrder(moved(key, to)),
    drop: (keep) => {
      if (keep && columnOrder) props.onMove(columnOrder);
      setColumnOrder(null);
    },
    toggle: (line, range) => (range ? extend(line) : toggle(line)),
    grab: (event, line) => order.grab(event, root, lines, line),
    fold: (id) => {
      const next = new Set(folded);
      if (!next.delete(id)) next.add(id);
      setFolded(next);
    },
    startAdding: (place: RowPlace | null) => {
      if (!place) return setAdding({ key: '', group: '' });
      const { group: into, sub } = place;
      const key = keyOf(place);
      unfold(into.id, key);
      setAdding({ key, group: into.id, ...(sub && { sub: sub.id }) });
    },
    regroup: (place, value) => void props.onRegroup?.(place, value),
    leave: (line, column, to) => {
      if (to === 'stay') grid.focus({ line, column });
      else {
        const at = lines.find(({ key }) => key === line);
        const row = at?.type === 'row' ? at.row : null;
        const step = to === 'next' ? 1 : -1;
        let next = column + step;
        // What only shows is passed by.
        while (row && columns[next - 1] && !canChange(columns[next - 1]!.field, row)) next += step;
        if (!columns[next - 1]) next = column;
        // At once, for the editor to have where to open.
        flushSync(() => grid.focus({ line, column: next }));
        if (next === column) return;
        // A toggle has no editor: it only gets the focus.
        root.current
          ?.querySelector<HTMLElement>(
            `[data-line="${CSS.escape(line)}"] [data-column="${next}"][aria-haspopup]`,
          )
          ?.click();
      }
    },
  });

  useImperativeHandle(ref, () => ({ add: () => actions.startAdding(null) }), [actions]);

  function stopAdding(goBack: boolean) {
    setAdding(null);
    if (!goBack || adding === null) return;
    const back = grouped ? `heading:${placeKey(adding.group, adding.sub)}` : FOOT_LINE;
    grid.focus({ line: back, column: NAME_COLUMN });
  }
  const create = (name: string) =>
    grouped && adding ? props.onAdd(name, adding.group, adding.sub) : props.onAdd(name, null);

  const focusedIn = (line: string) => (stop.line === line ? stop.column : null);

  return (
    <>
      <div className="bg-surface-subtle flex min-h-0 flex-col rounded-b-lg px-1 pb-1">
        <div
          ref={root}
          role="grid"
          aria-label={props.label}
          aria-rowcount={lines.length + 1 + Number(hasFoot)}
          aria-colcount={columns.length + 1}
          aria-multiselectable="true"
          aria-busy={loading}
          style={widthVariables(columns, props.widths, grouped, touch)}
          onScroll={(event) => {
            measure(event.currentTarget);
            event.currentTarget.toggleAttribute(
              'data-scrolled',
              event.currentTarget.scrollLeft > 0,
            );
          }}
          onFocus={grid.onFocus}
          onKeyDown={grid.onKeyDown}
          onKeyUp={grid.onKeyUp}
          className="group/table bg-surface ring-[light-dark(var(--color-line),transparent)] @container relative min-h-0 overflow-auto overscroll-x-contain rounded-lg ring-1"
        >
          <TableHeader
            root={root}
            icon={props.icon}
            columns={columns}
            group={group?.key ?? null}
            sort={sort}
            summaries={summaries}
            focused={focusedIn(HEAD_LINE)}
            allSelected={allSelected}
            filterable={props.onFilter !== undefined}
            addColumn={props.addColumn}
            actions={actions}
          />
          {loading ? (
            [0, 1, 2].map((row) => <PendingRow key={row} columns={columns} grouped={false} />)
          ) : (
            <div
              role="rowgroup"
              style={{ height }}
              className="relative w-full min-w-[calc(var(--total)+var(--gutter))]"
            >
              <GroupCards cards={behind} />
              {grouped ? (
                // The margin, which covers the cards when the table goes sideways.
                <div aria-hidden="true" className="bg-surface sticky left-0 z-2 h-full w-3" />
              ) : null}
              {visible.map((line) => (
                <Line
                  key={line.key}
                  line={line}
                  nameLabel={words?.name}
                  opens={props.onOpen !== undefined}
                  columns={columns}
                  group={group}
                  subgroup={subgroup}
                  summaries={summaries}
                  highlights={props.highlights}
                  selected={selected}
                  moves={moves}
                  regroups={props.onRegroup !== undefined}
                  shown={shown}
                  focused={focusedIn(line.key)}
                  actions={actions}
                  onAdd={create}
                  similar={similar}
                  onClose={stopAdding}
                />
              ))}
              {order.mark === null ? null : (
                <div
                  aria-hidden="true"
                  style={{ top: order.mark - 1 }}
                  className="bg-list-table absolute inset-x-0 z-5 h-px"
                />
              )}
            </div>
          )}
          {hasFoot ? (
            <TableFoot
              addLabel={words?.add}
              columns={columns}
              summaries={summaries}
              texts={props.summaryTexts}
              grouped={grouped}
              focused={focusedIn(FOOT_LINE)}
              index={lines.length + 2}
              newRow={
                adding !== null && canAdd ? (
                  <NewRow
                    label={words?.name}
                    columns={columns.length}
                    onAdd={create}
                    similar={similar}
                    onClose={stopAdding}
                  />
                ) : null
              }
              canAdd={canAdd}
              actions={actions}
            />
          ) : null}
        </div>
      </div>
      {!loading && rows.length === 0 && props.onClearFilters ? (
        <EmptyResult title={words?.empty} onClear={props.onClearFilters} />
      ) : null}
    </>
  );
}

/** What is behind the lines of each group and of each subgroup. */
const GroupCards = ({ cards }: { cards: TableCard[] }) =>
  cards.map(({ key, top, height, inner }) => (
    <div
      key={key}
      role="presentation"
      style={{ top, height }}
      className={cn(
        'absolute rounded-lg',
        inner ? 'bg-surface-sunken right-5 left-5' : 'bg-surface-subtle right-3 left-3',
      )}
    />
  ));
