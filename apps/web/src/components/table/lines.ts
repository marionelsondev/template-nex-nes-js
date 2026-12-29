import { coarsePointer } from '@/lib/coarse-pointer';
import type { RecordRow } from '../fields';
import { placeKey, type RowPlace } from './places';
import type { ListGroup, ListSubgroup } from './types';

/** Heights, with the line below each row: `--table-row` in touch.css. */
const rowHeight = (touch: boolean) => (touch ? 41 : 37);
/** For what happens after the first drawing: the server does not know who has a finger. */
export const ROW = rowHeight(coarsePointer());
export const HEAD = ROW;
/** The space above a card, and its title. */
const CARD_TOP = 8;
const HEADING = CARD_TOP + 44;
const SUBHEADING = 44;
const GROUP_GAP = 12;
const SUB_GAP = 8;
const CARD_END = 8;
/** Rows of skeleton while more are on the way: a page, so that what comes after does not move. */
const PENDING = 50;

export type TableLine = RowPlace & { key: string; index: number; top: number; height: number } & (
    | { type: 'heading'; open: boolean }
    | { type: 'row'; row: RecordRow }
    | { type: 'draft' | 'pending' | 'summary' | 'end' }
  );
/** What is behind the lines of a group, or of a subgroup. */
export interface TableCard {
  key: string;
  top: number;
  height: number;
  inner: boolean;
}

type Unplaced<Line> = Line extends unknown ? Omit<Line, 'top' | 'index'> : never;

/** Everything the table shows between the header and the foot, one below the other. */
export function tableLines(
  groups: ListGroup[],
  {
    grouped,
    folded,
    adding,
    summed,
    touch,
  }: {
    grouped: boolean;
    folded: ReadonlySet<string>;
    /** The place where a record is being made: right below its heading. */
    adding: string | null;
    /** Each group ends with what its columns calculate. */
    summed: boolean;
    touch: boolean;
  },
): { lines: TableLine[]; cards: TableCard[]; height: number } {
  const lines: TableLine[] = [];
  const cards: TableCard[] = [];
  let top = 0;
  const row = rowHeight(touch);
  const add = (line: Unplaced<TableLine>) => {
    lines.push({ ...line, top, index: lines.length });
    top += line.height;
  };

  /** What a group or a subgroup has below its heading. */
  function inside(place: RowPlace, id: string) {
    const part: ListSubgroup = place.sub ?? place.group;
    const base = { ...place, height: row };
    for (const one of part.rows)
      add({ ...base, type: 'row', key: `row:${id}:${one.id}`, row: one });
    const missing = part.hasMore
      ? Math.min(Math.max(part.count - part.rows.length, 1), PENDING)
      : 0;
    for (let index = 0; index < missing; index++)
      add({ ...base, type: 'pending', key: `pending:${id}:${index}` });
  }
  function card(place: RowPlace, id: string, rows: () => void) {
    const start = top;
    const base = { ...place, height: row };
    const open = !folded.has(id);
    const height = place.sub ? SUBHEADING : HEADING;
    add({ ...base, type: 'heading', key: `heading:${id}`, height, open });
    if (open) {
      if (adding === id) add({ ...base, type: 'draft', key: `draft:${id}` });
      rows();
      if (grouped && summed)
        add({ ...base, type: 'summary', key: `summary:${id}`, height: row - 1 });
    }
    if (open || !place.sub) add({ ...base, type: 'end', key: `end:${id}`, height: CARD_END });
    cards.push({ key: id, top: start, height: top - start, inner: place.sub !== null });
  }

  for (const group of groups) {
    const place = { group, sub: null };
    if (!grouped) {
      inside(place, group.id);
      continue;
    }
    top += GROUP_GAP;
    card(place, group.id, () => {
      if (!group.subgroups) return inside(place, group.id);
      group.subgroups.forEach((sub, index) => {
        if (index) top += SUB_GAP;
        const id = placeKey(group.id, sub.id);
        card({ group, sub }, id, () => inside({ group, sub }, id));
      });
    });
  }
  if (grouped) top += GROUP_GAP;
  // The outer cards go below the inner ones.
  cards.sort((one, other) => Number(one.inner) - Number(other.inner));
  return { lines, cards, height: top };
}
