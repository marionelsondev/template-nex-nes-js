import { summariesOf, type FieldSummary, type RecordField } from '../fields';
import type { ColumnTotal } from '../table';

/** What a new calculation starts with, in the order it is tried. */
const STANDARD: readonly FieldSummary[] = ['sum', 'count'];

/** Another property, with the same calculation when it has it. */
export function totalOf(field: RecordField, now: ColumnTotal | null): ColumnTotal {
  const summaries = summariesOf(field);
  const wanted = [now?.summary, ...STANDARD].find(
    (summary) => summary && summaries.includes(summary),
  );
  return { field: field.key, summary: wanted ?? summaries[0]! };
}
