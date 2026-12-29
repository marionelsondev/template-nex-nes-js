'use client';

import { useState } from 'react';
import { DatePickerPanel } from '@/components/base/date-picker-panel';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { dateLabel, FILTER_DATES, isCalendarDate } from '../fields/dates';
import { preservePickerFocus } from './filter-menu';

const shortcutStyle =
  'hover:bg-active mx-1.5 h-[34px] shrink-0 rounded-md px-2 text-left whitespace-nowrap aria-pressed:bg-selection min-[460px]:whitespace-normal min-[460px]:leading-tight';

function DynamicDates({ value, choose }: { value: string; choose: (day: string) => void }) {
  const [custom, setCustom] = useState(false);
  const [days, setDays] = useState('0');
  return (
    <>
      <span className="text-ink-tertiary hidden shrink-0 px-3.5 pt-1.5 pb-1 text-caption min-[460px]:block">
        Data dinâmica
      </span>
      {custom ? (
        <form
          className="flex shrink-0 flex-col gap-1 px-3 py-1"
          onSubmit={(e) => {
            e.preventDefault();
            choose(Number(days) === 0 ? 'today' : Number(days) + '-days');
          }}
        >
          <label className="text-caption text-ink-muted">
            Dias em relação a hoje
            <input
              type="number"
              required
              autoFocus
              value={days}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setDays(e.target.value)}
              className="mt-1 block h-7 w-full rounded-md border border-line-normal px-2 text-body text-ink"
            />
          </label>
          <button
            type="submit"
            className="hover:bg-active h-7 rounded-md border border-line-normal"
          >
            Aplicar
          </button>
        </form>
      ) : (
        <button type="button" className={shortcutStyle} onClick={() => setCustom(true)}>
          Personalizado…
        </button>
      )}
      {FILTER_DATES.map((id) => (
        <button
          type="button"
          key={id}
          aria-pressed={value === id}
          className={shortcutStyle}
          onClick={() => choose(id)}
        >
          {dateLabel(id)}
        </button>
      ))}
    </>
  );
}

function shortcutNamed(text: string) {
  const input = text.trim().toLowerCase();
  return FILTER_DATES.find((id) => dateLabel(id).toLowerCase() === input);
}

export function FilterDatePicker({
  label,
  value,
  onChange,
  onCancel,
  onClear,
  empty,
  startOpen = false,
}: {
  label: string;
  value: string;
  onChange: (day: string) => void;
  onCancel?: () => void;
  /** The date may be left out. */
  onClear?: () => void;
  /** Said while there is no date. */
  empty?: string;
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  function choose(day: string | null) {
    setOpen(false);
    if (day) onChange(day);
    else onClear?.();
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) onCancel?.();
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          title={value ? dateLabel(value) : undefined}
          className={cn(
            'hover:bg-selection focus-visible:bg-selection h-full min-w-0 truncate px-2 outline-none',
            !value && 'text-ink-tertiary data-[state=open]:text-ink',
          )}
        >
          {value ? dateLabel(value) : (empty ?? 'Selecionar data')}
        </button>
      </PopoverTrigger>
      <PopoverContent
        onCloseAutoFocus={preservePickerFocus}
        align="center"
        sideOffset={9}
        collisionPadding={8}
        aria-label={label}
        className="flex h-[348px] max-h-[var(--radix-popover-content-available-height)] w-[min(440px,calc(100vw-16px))] flex-col overflow-hidden rounded-xl border-line bg-elevated p-0 text-body text-ink max-[459px]:h-[398px]"
        onOpenAutoFocus={(event) => {
          if (event.currentTarget instanceof HTMLElement) {
            event.preventDefault();
            event.currentTarget.querySelector('input')?.focus();
          }
        }}
      >
        <DatePickerPanel
          inputLabel="Digite uma data"
          value={isCalendarDate(value) ? value : null}
          named={shortcutNamed}
          clearable={!!onClear && !!value}
          choose={choose}
          shortcuts={<DynamicDates value={value} choose={choose} />}
        />
      </PopoverContent>
    </Popover>
  );
}
