import type { RecordField, RecordRow } from '../fields';
import type { Highlight, ListGroup, ListLane, RowMoves, RowPlace } from '../table';
import type { ColumnTotalProps } from './column-total';

/**
 * Each promise settles when `groups` already has the answer: until then the board keeps
 * on the screen what the person did. A place is a column and, when the board has lanes, one of them.
 */
export type BoardActions = {
  /** `range`: from the last one chosen up to this one (Shift). */
  onSelect: (row: RecordRow, range: boolean) => void;
  /**
   * `position` counts the cards of the destination, without this one. False: the person gave up on
   * the way, in a window that asked for more, and the card goes back without a notice. A refusal
   * goes back with its text.
   */
  onMove: (row: RecordRow, to: RowPlace, position: number) => Promise<boolean | void>;
  /** Why a card went back. The screen has one notice at a time, and it is not of the board. */
  onProblem: (message: string) => void;
  onAdd: (name: string, to: RowPlace) => Promise<unknown>;
  onMore?: (place: RowPlace) => Promise<unknown>;
  onSave: (row: RecordRow, field: RecordField, value: unknown) => Promise<void>;
  onTotal: ColumnTotalProps['onTotal'];
  /** Takes the column of the records without a value off the board. */
  onHideNoValue?: () => void;
};

/** Every one is there: `useStable` keeps them the same. */
export type CardActions = Omit<BoardActions, 'onMore'> & Required<Pick<BoardActions, 'onMore'>>;

export interface RecordBoardProps extends BoardActions {
  /** What the board is, for screen readers: the name of the list. */
  label: string;
  /** What a new card is: "Adicionar projeto". */
  addLabel: string;
  /** With counts and sums ready. */
  groups: readonly ListGroup[];
  /** The field that separates the columns. */
  groupField: RecordField;
  /** What separates each column again, across all of them, in order. */
  lanes?: readonly ListLane[] | undefined;
  subgroupField?: RecordField | null;
  /** The lines of the card, in order. The name is always on top. */
  fields: readonly RecordField[];
  highlights?: readonly Highlight[] | undefined;
  /** Of each column, in px. */
  width: number;
  /** The columns share the window instead. */
  fit?: boolean | undefined;
  /** Only the name of the record. */
  compact: boolean;
  /** What can change place, as the data and the order of the view say. */
  moves: RowMoves;
  selected: ReadonlySet<string>;
  total: ColumnTotalProps['total'];
  totalFields: ColumnTotalProps['totalFields'];
}

/** What every card needs, whatever its column. */
export interface CardSettings {
  groupField: RecordField;
  subgroupField: RecordField | null;
  fields: readonly RecordField[];
  highlights: readonly Highlight[] | undefined;
  compact: boolean;
  moves: RowMoves;
  addLabel: string;
  instructions: string;
  actions: CardActions;
}
