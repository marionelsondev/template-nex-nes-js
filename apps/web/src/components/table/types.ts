import type { LucideIcon } from 'lucide-react';
import type { PointerEvent, ReactNode, Ref } from 'react';
import type { FieldSummary, Lookup, RecordField, RecordRef, RecordRow } from '../fields';
import type { ListColumn, TableView } from './columns';
import type { Highlight } from './highlight-dots';
import type { RowMoves, RowPlace } from './places';

/** The rows of a group that is separated again. */
export interface ListSubgroup {
  /** Of a choice, the id of the option. Empty: the rows without a value. */
  id: string;
  label: string;
  /** All of them, also the ones not read yet. */
  count: number;
  rows: RecordRow[];
  /** There are more to ask for (`onMore`). */
  hasMore?: boolean;
  /** A row can be made in it. */
  canCreate?: boolean;
  /** The results of the columns, ready to show. */
  summaries?: Record<string, string>;
  /** Of a column of a board: the result of its calculation. */
  columnTotal?: string;
  /** The record its rows have in common. */
  record?: RecordRef;
}
export interface ListGroup extends ListSubgroup {
  subgroups?: ListSubgroup[];
}

/** What separates each column of a board again, across all of them. */
export type ListLane = Omit<ListSubgroup, 'rows'>;
/** What every column of a board calculates. */
export interface ColumnTotal {
  /** The key of the field. */
  field: string;
  summary: FieldSummary;
}

/** What the table calls what it has. */
export interface TableWords {
  /** The button that makes one: "Adicionar projeto". */
  add?: string;
  /** What is asked in the new row: "Nome do projeto". */
  name?: string;
  /** With filters and without rows: "Nenhum projeto com esses filtros". */
  empty?: string;
}

/** Looks for the ones that exist while a new one is named, so that nobody makes it twice. */
export interface SimilarSearch {
  lookup: Lookup;
  /** One that already exists was chosen. */
  onPick: (record: RecordRef) => Promise<void>;
  /** Over the ones found. */
  title?: string;
  /** Beside the list: what is known about the highlighted one. */
  preview?: (record: RecordRef) => ReactNode;
}

/**
 * The table shows what it receives and tells what the person did. It knows no route and keeps
 * nothing but what is folded and where the focus is. Its height is the one of its content, up to
 * the height of the parent, which has to be a column with a limit (`flex min-h-0 flex-col`): the
 * table scrolls inside, and draws only the rows on the screen.
 */
export interface RecordTableHandle {
  /** Opens the new line at the end, as the button of the foot does. */
  add: () => void;
}

export interface RecordTableProps {
  ref?: Ref<RecordTableHandle>;
  /** Name of the list, for screen readers. */
  label: string;
  words?: TableWords;
  /** In the header of the name. */
  icon?: LucideIcon;
  /** Which view it is: a column added to the same one is scrolled to. */
  view?: string | undefined;
  /** In order. The first one is the name. */
  columns: ListColumn[];
  /** The rows: one group with everything when `group` is null. */
  groups: ListGroup[];
  /** The field that separates the rows, and the one that separates each group again. */
  group: RecordField | null;
  subgroup?: RecordField | null;
  widths: TableView['widths'];
  sort: TableView['sort'];
  /** The calculation chosen for the foot of each column, and its result, ready to show. */
  summaries: TableView['summaries'];
  summaryTexts: Record<string, string>;
  highlights?: readonly Highlight[];
  selected: ReadonlySet<string>;
  /** The first answer has not arrived. */
  loading?: boolean;
  /** Clears the filters. Given only when there are some: it changes the text of an empty table. */
  onClearFilters?: () => void;
  /** The end of the header: the button that adds a column. */
  addColumn?: ReactNode;

  /** Shows the record beside the table, or wherever the screen shows it. */
  onOpen?: (row: RecordRow) => void;
  onSave: (row: RecordRow, field: RecordField, value: unknown) => Promise<void>;
  onWidth: (column: string, width: number) => void;
  /** Every column, the name included, in the new order. */
  onMove: (columns: string[]) => void;
  /** At every letter. Empty: the name of the field again. */
  onRename: (column: string, label: string) => void;
  onDuplicate: (column: string) => void;
  onHide: (column: string) => void;
  onSort: (field: string, desc: boolean) => void;
  onSummary: (column: string, summary: FieldSummary | null) => void;
  /** Starts a filter by this field. Without it, the menu of the column does not offer it. */
  onFilter?: (field: string) => void;
  onSelect: (ids: Set<string>) => void;
  /** Creates in a group (its id), in a subgroup, or in the table. It rejects with the error to show. */
  onAdd: (name: string, group: string | null, sub?: string) => Promise<void>;
  /** Without it, the new line only creates. */
  similar?: SimilarSearch;
  /** What `onMoveRow` may be asked for. Without it the rows have no handle. */
  moves?: RowMoves;
  /**
   * Takes a row to `position` of a place, counted without it. It settles when `groups` has the
   * answer.
   */
  onMoveRow?: (row: RecordRow, to: RowPlace, position: number) => Promise<boolean | void>;
  /** The record in the heading of a group was changed for another: all its records go along. */
  onRegroup?: ((place: RowPlace, value: unknown) => Promise<unknown>) | undefined;
  /** The end of a place is near: more rows of it. */
  onMore?: (group: string, sub?: string) => Promise<unknown>;
}

/** The same functions for as long as the table is open, so that a row is drawn only when it changes. */
export type TableActions = Pick<
  RecordTableProps,
  'onSave' | 'onWidth' | 'onRename' | 'onDuplicate' | 'onHide' | 'onSort' | 'onSummary'
> & {
  onOpen: (row: RecordRow) => void;
  onFilter: (field: string) => void;
  selectAll: () => void;
  /** Puts a column in another position. */
  move: (column: string, to: number) => void;
  /** The same while it is dragged; letting it go keeps the order or gives up. */
  drag: (column: string, to: number) => void;
  drop: (keep: boolean) => void;
  /** Selects one row, or everything from the last one selected up to it. */
  toggle: (line: string, extend: boolean) => void;
  /** The handle of a row was taken, to put it in another place. */
  grab: (event: PointerEvent<HTMLElement>, line: string) => void;
  /** By the key of the place. */
  fold: (place: string) => void;
  /** Opens the line where the name of a new record is typed. Null: at the foot of the table. */
  startAdding: (place: RowPlace | null) => void;
  regroup: (place: RowPlace, value: unknown) => void;
  /** An editor was closed: the focus goes to a cell, and the Tab key opens the editor of the next. */
  leave: (line: string, column: number, to: 'stay' | 'next' | 'previous') => void;
};
