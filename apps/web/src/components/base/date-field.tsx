'use client';

import { CalendarDays } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { asDate, formatDay, isoOf } from '@/lib/calendar-date';
import { lazyOnIdle } from '@/lib/lazy';

const Calendar = lazyOnIdle(() => import('@/components/ui/calendar').then((m) => m.Calendar));

interface DateFieldProps extends Omit<
  ComponentProps<typeof Input>,
  'value' | 'onChange' | 'type' | 'className' | 'placeholder'
> {
  /** A day of the calendar (`2026-12-05`), or what was typed so far. */
  value: string;
  onChange: (value: string) => void;
}

/** A date, typed or chosen in the calendar of its button. Only the API reads what was typed. */
export function DateField({ value, onChange, disabled, ...props }: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const day = /^\d{4}-\d\d-\d\d$/.test(value) ? value : null;
  const selected = day ? asDate(day) : undefined;

  return (
    <div data-slot="date-field" className="relative">
      <Input
        {...props}
        value={day ? formatDay(day) : value}
        disabled={disabled}
        inputMode="numeric"
        autoComplete="off"
        placeholder="DD/MM/AAAA"
        className="pr-9"
        onChange={(event) => onChange(event.target.value)}
      />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            disabled={disabled}
            aria-label="Abrir calendário"
            className="text-ink-muted hover:text-ink focus-visible:ring-ring absolute top-1/2 right-1.5 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-sm outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50"
          >
            <CalendarDays className="size-4" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-auto p-0">
          <Calendar
            mode="single"
            selected={selected}
            defaultMonth={selected}
            onSelect={(date) => {
              // The day already chosen only closes the calendar: the text is what clears it.
              if (date) onChange(isoOf(date));
              setOpen(false);
            }}
            autoFocus
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
