import type { RecordField, RecordRow } from '../fields';
import {
  groupValue,
  type ListGroup,
  type ListLane,
  type ListSubgroup,
  type RowPlace,
} from '../table';
import { keyOf, rowsIn } from '../table/places';

/** Where a card is shown, before it is saved. `position` does not count the card itself. */
export interface Placement {
  id: string;
  from: string;
  to: string;
  position: number;
}

export interface DragGroup {
  id: string;
  /** Its rows can leave, and nothing enters. */
  closed?: boolean;
}
/** What is dragged and where to: the columns of a board, the days of a list. */
export interface DragColumn<G extends DragGroup, R extends { id: string }> {
  group: G;
  rows: readonly R[];
}

/** A column of the board or, when it has lanes, what a column has in one of them. */
interface Cell extends DragGroup {
  place: RowPlace;
  canCreate: boolean;
}
export type BoardCell = DragColumn<Cell, RecordRow>;

/** The place of a lane in a column, even when there is nothing there yet. */
function inLane(group: ListGroup, lane: ListLane): BoardCell {
  const known = group.subgroups?.find(({ id }) => id === lane.id);
  const canCreate = !!group.canCreate && !!lane.canCreate;
  const sub: ListSubgroup = known ?? { ...lane, count: 0, canCreate, hasMore: false, rows: [] };
  const place = { group, sub };
  return { group: { id: keyOf(place), place, canCreate: !!sub.canCreate }, rows: sub.rows };
}

/** The cells of the board, one lane after the other. */
export const cellsOf = (
  groups: readonly ListGroup[],
  lanes: readonly ListLane[] | undefined,
): BoardCell[] =>
  lanes
    ? lanes.flatMap((lane) => groups.map((group) => inLane(group, lane)))
    : groups.map((group) => {
        const place = { group, sub: null };
        return {
          group: { id: keyOf(place), place, canCreate: !!group.canCreate },
          rows: rowsIn(place),
        };
      });

/** Takes the cards to where they were put. A column nobody touched keeps the same object. */
export function arrange<G extends DragGroup, R extends { id: string }>(
  columns: readonly DragColumn<G, R>[],
  placements: readonly Placement[],
): readonly DragColumn<G, R>[] {
  let result = columns;
  for (const { id, to, position } of placements) {
    const row = result.flatMap((column) => column.rows).find((item) => item.id === id);
    if (!row || !result.some((column) => column.group.id === to)) continue;
    result = result.map((column) => {
      const here = column.rows.includes(row);
      if (!here && column.group.id !== to) return column;
      const rows = column.rows.filter((item) => item !== row);
      if (column.group.id === to) rows.splice(position, 0, row);
      return { group: column.group, rows };
    });
  }
  return result;
}

/** What tells one group from another in a value. Null: the value does not say it. */
function idIn(row: RecordRow, field: RecordField | null): string | null {
  const value = field && row.values[field.key];
  if (typeof value === 'string') return value;
  return value && typeof value === 'object' && 'id' in value ? value.id : null;
}

/** The cards whose value already says another place: they change on the screen before it is saved. */
export function changed(
  cells: readonly BoardCell[],
  groupField: RecordField,
  subgroupField: RecordField | null,
): Placement[] {
  const groups = new Set(cells.map(({ group }) => group.place.group.id));
  const lanes = new Set(cells.map(({ group }) => group.place.sub?.id));
  return cells.flatMap(({ group: { id: from, place }, rows }) =>
    rows.flatMap((row) => {
      const says = (field: RecordField | null, known: ReadonlySet<string | undefined>) => {
        const id = idIn(row, field);
        return id !== null && known.has(id) ? id : null;
      };
      const group = says(groupField, groups) ?? place.group.id;
      const lane = place.sub && (says(subgroupField, lanes) ?? place.sub.id);
      if (group === place.group.id && lane === (place.sub?.id ?? null)) return [];
      const to = cells.find(
        (cell) =>
          cell.group.place.group.id === group && (cell.group.place.sub?.id ?? null) === lane,
      );
      return to ? [{ id: row.id, from, to: to.group.id, position: 0 }] : [];
    }),
  );
}

/** The value a record gets by being put in a group. Undefined: only who saves it knows. */
const valueIn = (
  field: RecordField,
  part: ListSubgroup,
  now: RecordRow['values'][string],
): RecordRow['values'][string] =>
  // Of several records only the first changes, and which ones stay is said by who saves it.
  field.type === 'records' && part.id && Array.isArray(now) && now.length
    ? undefined
    : groupValue(field, part);
/** The row with the values the person just chose by dropping it there. */
export function inPlace<R extends Pick<RecordRow, 'values'>>(
  row: R,
  { group, sub }: RowPlace,
  groupField: RecordField,
  subgroupField: RecordField | null,
): R {
  const values = { ...row.values };
  const own = valueIn(groupField, group, values[groupField.key]);
  if (own !== undefined) values[groupField.key] = own;
  const inside =
    sub && subgroupField ? valueIn(subgroupField, sub, values[subgroupField.key]) : undefined;
  if (inside !== undefined && subgroupField) values[subgroupField.key] = inside;
  return { ...row, values };
}
