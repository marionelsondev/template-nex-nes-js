import { ArrowLeftRight, ChevronDown, Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { FieldValue, type RecordField, type RecordValue } from '../fields';
import { FieldEditor } from '../fields/field-editor';
import { keyOf, type RowPlace } from './places';
import type { ListSubgroup, TableActions } from './types';
import { NAME_COLUMN } from './use-grid-focus';

/** What the records of the group have in common, drawn as in a cell. Null: only the text says it. */
function commonValue({ record, id }: ListSubgroup, field: RecordField): RecordValue {
  if (record) return field.type === 'records' ? [record] : record;
  if (!field.choices?.some((choice) => choice.id === id)) return null;
  return field.type === 'choices' ? [id] : id;
}

const round =
  'text-ink-tertiary hover:bg-tint hover:text-ink focus-visible:ring-ring grid size-6 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 [&_svg]:size-4';

/** What a group or a subgroup is and how many records it has. It folds the rows. */
export function GroupHeading({
  place,
  field,
  open,
  focused,
  changes,
  actions,
}: {
  place: RowPlace;
  field: RecordField;
  open: boolean;
  /** The column of the keyboard, when it is in this line. */
  focused: number | null;
  /** Its records may go to another one. */
  changes: boolean;
  actions: TableActions;
}) {
  const group = place.sub ?? place.group;
  const value = commonValue(group, field);
  const swap = useRef<HTMLButtonElement>(null);
  const [changing, setChanging] = useState(false);

  const links = field.type === 'record' || field.type === 'records';
  const swaps = changes && links && group.record !== undefined;
  // The arrows walk through what there is.
  const columns = ['fold', ...(group.canCreate ? ['add'] : []), ...(swaps ? ['swap'] : [])];
  const stop =
    focused === null ? null : columns[Math.min(Math.max(focused, 1), columns.length) - 1];
  const cell = (name: string) => ({
    'data-column': NAME_COLUMN + columns.indexOf(name),
    tabIndex: stop === name ? 0 : -1,
  });

  return (
    <div
      role="gridcell"
      className={cn(
        'group/heading sticky left-(--gutter) flex h-11 w-max max-w-[calc(100cqw-2.5rem)] items-center pr-2',
        !place.sub && 'ml-2',
      )}
    >
      <button
        type="button"
        {...cell('fold')}
        aria-expanded={open}
        onClick={() => actions.fold(keyOf(place))}
        className="text-ink focus-visible:ring-ring flex h-7 min-w-0 items-center gap-2 rounded-sm pr-1 text-[13px] outline-none focus-visible:ring-2"
      >
        <span className="text-ink-tertiary grid size-5 shrink-0 place-items-center">
          <ChevronDown
            aria-hidden="true"
            strokeWidth={3}
            className={cn('size-2.5 transition-transform duration-150', !open && '-rotate-90')}
          />
        </span>
        {value === null ? (
          <span className={cn('truncate', group.id ? 'text-ink-soft' : 'text-ink-tertiary italic')}>
            {group.label}
          </span>
        ) : (
          <FieldValue field={field} value={value} place="table" />
        )}
        <span className="text-ink-tertiary shrink-0 pl-1.5 text-xs tabular-nums">
          {group.count}
        </span>
      </button>
      {group.canCreate ? (
        <button
          type="button"
          {...cell('add')}
          aria-label={`Adicionar em ${group.label}`}
          onClick={() => actions.startAdding(place)}
          className={round}
        >
          <Plus aria-hidden="true" />
        </button>
      ) : null}
      {swaps ? (
        <button
          ref={swap}
          type="button"
          {...cell('swap')}
          aria-haspopup="dialog"
          aria-expanded={changing}
          aria-label={`Trocar ${group.label} por outro`}
          title="Trocar em todos deste grupo"
          onClick={() => setChanging(true)}
          className={cn(
            round,
            'opacity-0 group-hover/heading:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 pointer-coarse:opacity-100 [&_svg]:size-3.5',
          )}
        >
          <ArrowLeftRight aria-hidden="true" />
        </button>
      ) : null}
      {changing ? (
        <FieldEditor
          cell={swap}
          // Of several, the group is of the first one: one takes its place.
          field={{ ...field, type: 'record' }}
          value={group.record ?? null}
          place="table"
          opening={{ height: 0, typed: '' }}
          refusal={null}
          onClose={(exit, change) => {
            setChanging(false);
            if (exit !== null) swap.current?.focus({ preventScroll: true });
            if (change) actions.regroup(place, change.value);
          }}
        />
      ) : null}
    </div>
  );
}
