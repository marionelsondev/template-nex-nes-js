import { cn } from '@/lib/utils';
import { toneDot, toneName } from '../fields/tones';
import type { RecordRow, Tone } from '../fields';

/** A dot beside the name of each record that has it (`RecordRow.highlights`). */
export interface Highlight {
  id: string;
  name?: string;
  color: Tone;
}

const sizes = { table: 'border-line size-2.5 border', card: 'size-3' };

/** A dot for each highlight the record has. */
export function HighlightDots({
  row,
  highlights,
  place,
}: {
  row: Pick<RecordRow, 'highlights'>;
  highlights: readonly Highlight[] | undefined;
  /** In the cell of the name, or beside the title of a card. */
  place: keyof typeof sizes;
}) {
  const passed = row.highlights?.flatMap((id) => highlights?.find((one) => one.id === id) ?? []);
  if (!passed?.length) return null;
  return (
    <span className="flex shrink-0 items-center gap-1">
      {passed.map(({ id, name, color }) => {
        const label = name || `Destaque ${toneName(color)}`;
        return (
          <span
            key={id}
            role="img"
            aria-label={label}
            title={label}
            className={cn('rounded-full', sizes[place], toneDot(color))}
          />
        );
      })}
    </span>
  );
}
