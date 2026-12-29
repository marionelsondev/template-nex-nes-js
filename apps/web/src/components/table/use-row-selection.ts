import { useLayoutEffect, useRef } from 'react';
import type { TableLine } from './lines';

/** Selecting rows one by one, or everything between two of them. Lines are given by their key. */
export function useRowSelection(
  lines: TableLine[],
  selected: ReadonlySet<string>,
  onSelect: (ids: Set<string>) => void,
) {
  /** Where the range began, where it ends and what was already selected before it. */
  const range = useRef<{ from: string; to: string; before: ReadonlySet<string> } | null>(null);
  useLayoutEffect(() => {
    if (!selected.size) range.current = null;
  }, [selected]);

  const id = (key: string) => {
    const line = lines.find((other) => other.key === key);
    return line?.type === 'row' ? line.row.id : undefined;
  };

  function toggle(line: string) {
    const row = id(line);
    if (!row) return;
    const next = new Set(selected);
    if (!next.delete(row)) next.add(row);
    range.current = { from: line, to: line, before: next };
    onSelect(next);
  }

  /** `from` is where the focus was, when it walks; without it the range goes on from the last row. */
  function extend(to: string, from?: string) {
    if (!range.current || (from && range.current.to !== from))
      range.current = { from: from ?? to, to, before: selected };
    const { from: start, before } = range.current;
    range.current.to = to;
    const ends = [start, to].map((key) => lines.findIndex((line) => line.key === key));
    const next = new Set(before);
    for (const line of lines.slice(Math.min(...ends), Math.max(...ends) + 1))
      if (line.type === 'row') next.add(line.row.id);
    onSelect(next);
  }

  return { toggle, extend };
}
