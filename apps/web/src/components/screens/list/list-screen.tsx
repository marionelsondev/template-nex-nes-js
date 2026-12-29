'use client';

import { Plus, type LucideIcon } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { EmptyState } from '@/components/base/empty-state';
import { inPlace, RecordBoard } from '@/components/board';
import { readValue, type RecordField, type RecordRef, type RecordRow } from '@/components/fields';
import { pillButton } from '@/components/fields/menu';
import {
  applyFilters,
  conditionsOf,
  FilterBar,
  type FilterBarHandle,
  type FilterRule,
} from '@/components/filters';
import { useToast } from '@/components/layout/toast-provider';
import {
  AddFieldMenu,
  FieldsMenu,
  groupRows,
  MANUAL,
  moveRow,
  RecordTable,
  sortRows,
  SortMenu,
  summaryTexts,
  useTableView,
  type RecordTableHandle,
  type RowPlace,
  type TableView,
} from '@/components/table';
import { lazyOnIdle } from '@/lib/lazy';
import { cn } from '@/lib/utils';
import type { Memory } from '@/mock/memory';
import { ListSelection } from './list-selection';
import { useOpened } from './use-opened';
import { DensitySwitch, ViewMenu, type ListLayout } from './view-menu';

const ListSide = lazyOnIdle(() => import('./list-side').then((m) => m.ListSide));

export interface ListWords {
  /** "Registros". */
  many: string;
  /** "Adicionar registro". */
  add: string;
  /** "Nome do registro". */
  name: string;
  /** With filters and without rows. */
  empty: string;
}

interface ListScreenProps {
  title: string;
  /** Where it is, for the links to its records. */
  href: string;
  icon: LucideIcon;
  /** The color of the square of the icon. */
  tone: string;
  words: ListWords;
  /** Every field, the name first. */
  fields: readonly RecordField[];
  rows: Memory<RecordRow[]>;
  /** What a new record starts with. */
  fresh: RecordRow['values'];
  /** Under the name, in the panel of a record. */
  detail?: (row: RecordRow) => string | undefined;
  /** Who can be the owner of a record. */
  owners: readonly RecordRef[];
  layout: ListLayout;
  view?: Partial<TableView>;
}

/** A list of records: its filters, and the records as a table or as a board. */
export function ListScreen(props: ListScreenProps) {
  const { title, href, icon: Icon, words, fields, fresh } = props;
  const all = props.rows.use();
  const { set } = props.rows;
  const toast = useToast();
  const opened = useOpened();
  const [layout, setLayout] = useState(props.layout);
  const [rules, setRules] = useState<FilterRule[]>([]);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const lastSelected = useRef<string | null>(null);
  const filterBar = useRef<FilterBarHandle>(null);
  const table = useRef<RecordTableHandle>(null);

  // A long text has the panel of the record.
  const shownFields = useMemo(() => fields.filter(({ type }) => type !== 'longText'), [fields]);
  const { view, change, columns, tableProps } = useTableView(shownFields, props.view);
  const group = fields.find(({ key }) => key === layout.group) ?? null;
  const board = layout.layout === 'board' && !!group;
  const manual = view.sort.field === MANUAL;

  const rows = useMemo(() => {
    const linked = all.map((row) => ({ ...row, href: `${href}?open=${row.id}` }));
    return sortRows(applyFilters(linked, fields, rules), fields, view.sort);
  }, [all, href, fields, rules, view.sort]);
  const groups = useMemo(
    () =>
      groupRows(rows, {
        group,
        columns,
        summaries: view.summaries,
        canCreate: true,
        total: layout.total,
        fields,
      }),
    [rows, group, columns, view.summaries, layout.total, fields],
  );
  const chosen = rows.filter(({ id }) => selected.has(id));
  const beside = all.find(({ id }) => id === opened.id);

  /** It rejects with the reason a value was refused, which is shown at the field. */
  const save = (row: RecordRow, field: RecordField, value: unknown) =>
    new Promise<void>((saved) => {
      const next = readValue(field, value, row.values[field.key]);
      set((now) =>
        now.map((one) => {
          if (one.id !== row.id) return one;
          if (field.key === 'name') return { ...one, name: next as string };
          return { ...one, values: { ...one.values, [field.key]: next } };
        }),
      );
      saved();
    });
  function add(name: string, place: RowPlace | undefined) {
    const made: RecordRow = { id: crypto.randomUUID(), name: name.trim(), values: fresh };
    const row = place && group ? inPlace(made, place, group, null) : made;
    set((now) => [...now, row]);
    if (!applyFilters([row], fields, rules).length)
      toast({ message: `${row.name} foi criado, mas os filtros não mostram` });
    return Promise.resolve();
  }
  function move(row: RecordRow, to: RowPlace, position: number) {
    set((now) => moveRow(now, row.id, to, position, { group }));
    return Promise.resolve();
  }
  function select(row: RecordRow, range: boolean) {
    const ids = groups.flatMap((part) => part.rows.map(({ id }) => id));
    const from = range && lastSelected.current ? ids.indexOf(lastSelected.current) : -1;
    const at = ids.indexOf(row.id);
    lastSelected.current = row.id;
    setSelected((now) => {
      const next = new Set(now);
      if (from >= 0)
        for (const id of ids.slice(Math.min(from, at), Math.max(from, at) + 1)) next.add(id);
      else if (!next.delete(row.id)) next.add(row.id);
      return next;
    });
  }
  /** Changes the chosen ones, and offers the way back. */
  function changeChosen(message: string, changeRows: (now: RecordRow[]) => RecordRow[]) {
    const before = all;
    set(changeRows);
    toast({ message, undo: () => set(() => before) });
  }

  const moves = { manual, group: true, sub: false };
  const summed = useMemo(
    () => fields.filter(({ type }) => ['money', 'number', 'percent', 'rating'].includes(type)),
    [fields],
  );

  return (
    <div data-slot="list-screen" className="relative flex h-full min-h-0 min-w-0 flex-col">
      <header className="@container flex min-h-[59px] shrink-0 items-center gap-2 px-5 pt-[15px] pb-2.5">
        <span
          className={cn(
            'relative grid size-6 shrink-0 place-items-center overflow-hidden rounded-md before:absolute before:inset-0 before:bg-current before:opacity-15 [&_svg]:size-3.5',
            props.tone,
          )}
        >
          <Icon aria-hidden />
        </span>
        <h1 className="text-ink min-w-0 truncate pr-2 text-[13px] font-medium">{title}</h1>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <div className="flex items-center">
            <SortMenu
              sort={view.sort}
              fields={shownFields}
              onChange={(sort) => change({ sort })}
              manual
            />
            <ViewMenu
              fields={fields}
              view={layout}
              onChange={(next) => setLayout((now) => ({ ...now, ...next }))}
            />
            <FieldsMenu
              fields={shownFields}
              columns={columns}
              onChange={(visible) => change({ visible })}
            />
          </div>
          {/* Each group and each column has a button of its own. */}
          {!group && (
            <button
              type="button"
              aria-label={words.add}
              onClick={() => table.current?.add()}
              className={cn(
                pillButton,
                'bg-ink text-surface hover:bg-ink/90 pr-3 pl-2.5 focus-visible:ring-offset-2 @max-[560px]:px-[7px]',
              )}
            >
              <Plus aria-hidden />
              <span className="@max-[560px]:hidden">{words.add}</span>
            </button>
          )}
        </div>
      </header>
      <div className="px-2.5">
        <FilterBar
          ref={filterBar}
          title={`Filtrar ${words.many.toLowerCase()}`}
          conditions={useMemo(() => conditionsOf(fields, all), [fields, all])}
          rules={rules}
          onChange={setRules}
        >
          {board && (
            <DensitySwitch
              compact={layout.compact}
              onChange={(compact) => setLayout((now) => ({ ...now, compact }))}
            />
          )}
        </FilterBar>
      </div>
      <div onClickCapture={opened.openLinked} className="flex min-h-0 flex-1 flex-col px-2.5">
        {board ? (
          <RecordBoard
            label={title}
            addLabel={words.add}
            groups={groups}
            groupField={group}
            fields={columns
              .filter(({ key, field }) => key !== 'name' && field.key !== group.key)
              .map(({ field, label }) => ({ ...field, label }))}
            width={layout.width}
            fit={layout.fit}
            compact={layout.compact}
            moves={moves}
            selected={selected}
            total={layout.total}
            totalFields={summed}
            onTotal={(total) => setLayout((now) => ({ ...now, total }))}
            onSelect={select}
            onMove={move}
            onProblem={(message) => toast({ message, problem: true })}
            onAdd={add}
            onSave={save}
          />
        ) : (
          <RecordTable
            ref={table}
            label={title}
            words={words}
            icon={Icon}
            {...tableProps}
            groups={groups}
            group={group}
            summaryTexts={summaryTexts(rows, columns, view.summaries)}
            selected={selected}
            {...(rules.length > 0 && { onClearFilters: () => setRules([]) })}
            addColumn={
              <AddFieldMenu
                fields={shownFields}
                columns={columns}
                onChange={(visible) => change({ visible })}
              >
                <button
                  type="button"
                  aria-label="Adicionar propriedade"
                  title="Adicionar propriedade"
                  className="text-ink-tertiary hover:bg-surface-subtle hover:text-ink focus-visible:ring-ring grid size-6 place-items-center rounded-full outline-none focus-visible:ring-2"
                >
                  <Plus aria-hidden className="size-4" />
                </button>
              </AddFieldMenu>
            }
            onOpen={(row) => opened.open(row.id)}
            onSave={save}
            onFilter={(field) => filterBar.current?.add(field)}
            onSelect={setSelected}
            onAdd={(name, id) =>
              add(
                name,
                groups.flatMap((part) => (part.id === id ? { group: part, sub: null } : []))[0],
              )
            }
            moves={moves}
            onMoveRow={move}
          />
        )}
        {!all.length && !board && (
          <EmptyState icon={Icon} title={`Nada em ${title.toLowerCase()} ainda`}>
            {`Use “${words.add}” para criar o primeiro.`}
          </EmptyState>
        )}
      </div>
      <ListSelection
        rows={chosen}
        words={words}
        choice={fields.find(({ type }) => type === 'choice')}
        owner={fields.find(({ key }) => key === 'owner')}
        owners={props.owners}
        onChange={(field, value) =>
          changeChosen(`${field.label}: alteração feita em ${chosen.length}`, (now) =>
            now.map((row) =>
              selected.has(row.id)
                ? { ...row, values: { ...row.values, [field.key]: value } }
                : row,
            ),
          )
        }
        onDelete={() => {
          changeChosen(chosen.length === 1 ? 'Excluído' : `${chosen.length} excluídos`, (now) =>
            now.filter(({ id }) => !chosen.some((row) => row.id === id)),
          );
          setSelected(new Set());
        }}
        onClear={() => setSelected(new Set())}
      />
      {beside && (
        <ListSide
          row={beside}
          detail={props.detail?.(beside)}
          fields={fields}
          onSave={(field, value) => save(beside, field, value)}
          onClose={() => opened.open(null)}
        />
      )}
    </div>
  );
}
