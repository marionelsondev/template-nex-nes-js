'use client';

import { CalendarDays, RotateCcw, UserRound } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { resolveDate } from '@/components/fields';
import {
  FilterChip,
  FilterDatePicker,
  FilterMenu,
  FilterOptions,
  type Choice,
  type FilterField,
} from '@/components/filters';
import { preservePickerFocus } from '@/components/filters/filter-menu';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import type { DateRange, InsightsFilters, PeriodType } from '@/mock/insights';
import { people } from '@/mock/people';
import { formatRange } from './format';

const periods: { value: PeriodType; label: string }[] = [
  { value: 'since', label: 'a partir de' },
  { value: 'on', label: 'no dia' },
  { value: 'today', label: 'Hoje' },
  { value: 'this_week', label: 'Esta semana' },
  { value: 'this_month', label: 'Este mês' },
  { value: 'last_month', label: 'Mês passado' },
  { value: 'last_30_days', label: 'Últimos 30 dias' },
  { value: 'last_90_days', label: 'Últimos 90 dias' },
  { value: 'custom', label: 'Personalizado' },
];
const ALL = 'all';
const owners: Choice[] = [
  { value: ALL, label: 'Toda a organização' },
  ...people.map((person) => ({ value: person.id, label: person.name, avatar: person })),
];

interface Filter extends FilterField<'period' | 'owner'> {
  value: string;
  active: boolean;
  options: Choice[];
  change: (value: string) => void;
  clear: () => void;
}
type DateCondition = 'since' | 'on';

const LABEL = 'flex shrink-0 items-center pl-2.5 pr-1.5';
const CONDITION = 'flex shrink-0 items-center border-x border-line px-1.5 text-ink-tertiary';

/** The part of a chip that opens its options. */
function InsightChip({
  filter,
  title,
  condition,
  dated = false,
  children,
}: {
  filter: Filter;
  /** On hover. */
  title?: string | undefined;
  condition: string;
  /** The value is a date, which has a picker of its own in `children`. */
  dated?: boolean;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { label, options, value } = filter;
  const selected = options.find((option) => option.value === value);
  return (
    <FilterChip label={label} onRemove={filter.clear}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={label}
            title={title}
            className={cn(
              'hover:bg-selection aria-expanded:bg-selection flex min-w-0 items-stretch focus-visible:outline-offset-[-2px]',
              dated && 'shrink-0',
            )}
          >
            <span className={LABEL}>{label}</span>
            <span className={CONDITION}>{condition}</span>
            {!dated && (
              <span className="flex max-w-52 min-w-0 items-center pr-1 pl-2.5">
                <span className="truncate">{selected?.label}</span>
              </span>
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent
          onCloseAutoFocus={preservePickerFocus}
          aria-label={label}
          className="border-line bg-elevated w-[min(300px,calc(100vw-24px))] rounded-xl p-1.5"
        >
          <FilterOptions filter={filter} close={() => setOpen(false)} />
        </PopoverContent>
      </Popover>
      {children}
    </FilterChip>
  );
}

export function InsightsFilterBar({
  filters,
  shown,
  today,
  onChange,
}: {
  filters: InsightsFilters;
  /** The days the numbers are about. */
  shown: DateRange;
  today: string;
  onChange: (next: Partial<InsightsFilters>) => void;
}) {
  /** Chosen, and still without its date. */
  const [pending, setPending] = useState<DateCondition | null>(null);
  const clearPeriod = () => {
    setPending(null);
    onChange({ period: null, from: '', to: '' });
  };
  const period: Filter = {
    key: 'period',
    label: 'Período',
    icon: CalendarDays,
    value: pending ?? filters.period ?? '',
    active: pending !== null || filters.period !== null,
    options: periods,
    change: (value) => {
      if (value === 'since' || value === 'on') return setPending(value);
      setPending(null);
      onChange({
        period: value as PeriodType,
        ...(value === 'custom' ? shown : { from: '', to: '' }),
      });
    },
    clear: clearPeriod,
  };
  const owner: Filter = {
    key: 'owner',
    label: 'Responsável',
    icon: UserRound,
    value: filters.ownerId ?? ALL,
    active: filters.ownerId !== null,
    options: owners,
    change: (value) => onChange({ ownerId: value === ALL ? null : value }),
    clear: () => onChange({ ownerId: null }),
  };
  const all = [period, owner];
  const count = all.filter(({ active }) => active).length;
  const range = period.value === 'custom';
  const dated = range || period.value === 'since' || period.value === 'on';
  /** A picker also gives days that follow the calendar, as `-7-days`. */
  const day = (value: string) => resolveDate(value, today);

  return (
    <div role="group" aria-label="Filtros" className="flex min-w-0 flex-wrap items-center gap-1">
      {period.active && (
        <InsightChip
          filter={period}
          title={pending ? undefined : formatRange(shown)}
          dated={dated}
          condition={
            range
              ? 'entre'
              : dated
                ? periods.find(({ value }) => value === period.value)!.label
                : 'em'
          }
        >
          {dated && (
            <FilterDatePicker
              key={pending ?? 'from'}
              label={range ? 'De' : 'Selecionar data'}
              value={pending ? '' : filters.from}
              startOpen={pending !== null}
              onCancel={() => setPending(null)}
              onChange={(value) => {
                setPending(null);
                const from = day(value);
                onChange(range ? { from } : { period: pending ?? filters.period, from, to: '' });
              }}
            />
          )}
          {range && (
            <>
              <span aria-hidden className="text-ink-tertiary self-center">
                –
              </span>
              <FilterDatePicker
                label="Até"
                value={filters.to}
                onChange={(value) => onChange({ to: day(value) })}
              />
            </>
          )}
        </InsightChip>
      )}
      {owner.active && <InsightChip filter={owner} condition="em" />}
      <FilterMenu fields={all} compact={count > 0} title="Filtrar dados">
        {(field, close) => (
          <FilterOptions filter={field.key === 'period' ? period : owner} close={close} />
        )}
      </FilterMenu>
      {count > 1 && (
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className="text-ink-tertiary"
          aria-label="Limpar filtros"
          title="Limpar filtros"
          onClick={() => {
            clearPeriod();
            onChange({ ownerId: null });
          }}
        >
          <RotateCcw className="size-3.5" />
        </Button>
      )}
    </div>
  );
}
