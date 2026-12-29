import type { RowPlace } from '../table';

/** How a place of the board is called: its column and, inside it, its lane. */
export const placeName = ({ group, sub }: RowPlace) =>
  sub ? `${group.label}, ${sub.label}` : group.label;
