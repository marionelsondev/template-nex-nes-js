import type { RecordRow } from '../fields';
import type { ListGroup, ListSubgroup } from './types';

/** Where a row is: a group and, when the groups are separated again, one of its subgroups. */
export interface RowPlace {
  group: ListGroup;
  sub: ListSubgroup | null;
}
/** What can change place in this list, as the data and the order of the view say. */
export interface RowMoves {
  /** Inside a group, because the order is by hand. */
  manual: boolean;
  /** To another group, and to another subgroup. */
  group: boolean;
  sub: boolean;
}
export interface Placement {
  id: string;
  to: RowPlace;
  position: number;
}

export const placeKey = (group: string, sub?: string | null) =>
  sub === null || sub === undefined ? group : `${group}\t${sub}`;
export const keyOf = ({ group, sub }: RowPlace) => placeKey(group.id, sub?.id);

/** Everything that holds rows, in the order of the screen. */
export const placesOf = (groups: readonly ListGroup[]): RowPlace[] =>
  groups.flatMap((group): RowPlace[] =>
    group.subgroups ? group.subgroups.map((sub) => ({ group, sub })) : [{ group, sub: null }],
  );
export const rowsIn = ({ group, sub }: RowPlace) => (sub ?? group).rows;

/** The place of a record inside a group: the same subgroup, even when the group has none yet. */
export function insideGroup(group: ListGroup, { sub }: RowPlace): RowPlace {
  if (!sub) return { group, sub: null };
  const same = group.subgroups?.find(({ id }) => id === sub.id);
  if (same) return { group, sub: same };
  const { summaries: _, ...head } = sub;
  return { group, sub: { ...head, rows: [], count: 0, hasMore: false } };
}

export function allows(moves: RowMoves, from: RowPlace, to: RowPlace): boolean {
  const sameGroup = from.group.id === to.group.id;
  const sameSub = from.sub?.id === to.sub?.id;
  if (sameGroup && sameSub) return moves.manual;
  return (sameGroup || moves.group) && (sameSub || moves.sub);
}

function without<Part extends ListSubgroup>(part: Part, id: string): Part {
  const rows = part.rows.filter((row) => row.id !== id);
  return rows.length === part.rows.length ? part : { ...part, rows, count: part.count - 1 };
}
const withRow = <Part extends ListSubgroup>(
  part: Part,
  row: RecordRow,
  position: number,
): Part => ({
  ...part,
  rows: part.rows.toSpliced(position, 0, row),
  count: part.count + 1,
});

/** The groups with a row already where it was put, and the counts that go with it. */
export function put(groups: ListGroup[], { id, to, position }: Placement): ListGroup[] {
  const row = placesOf(groups)
    .flatMap(rowsIn)
    .find((one) => one.id === id);
  if (!row || !groups.some((group) => group.id === to.group.id)) return groups;
  return groups.map((group) => {
    const target = group.id === to.group.id;
    if (!group.subgroups) {
      const rest = without(group, id);
      return target ? withRow(rest, row, position) : rest;
    }
    let subgroups = group.subgroups.map((sub) => without(sub, id));
    const left = subgroups.some((sub, index) => sub !== group.subgroups![index]);
    if (target && to.sub) {
      const { sub } = to;
      if (!subgroups.some((one) => one.id === sub.id)) subgroups = [...subgroups, sub];
      subgroups = subgroups.map((one) => (one.id === sub.id ? withRow(one, row, position) : one));
    } else if (!left) return group;
    return { ...group, subgroups, count: group.count - Number(left) + Number(target) };
  });
}
