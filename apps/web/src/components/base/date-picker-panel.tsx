'use client';

import { ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { asDate, formatDay, isoOf, readDay } from '@/lib/calendar-date';
import { lazyOnIdle } from '@/lib/lazy';
import { cn } from '@/lib/utils';

const Calendar = lazyOnIdle(() => import('@/components/ui/calendar').then((m) => m.Calendar));

const nav =
  'text-ink-tertiary hover:bg-active hover:text-ink grid size-6 shrink-0 place-items-center rounded-md outline-none focus-visible:ring-1 focus-visible:ring-ring';
const combo =
  'hover:bg-active relative flex h-7 min-w-0 items-center justify-between gap-1 rounded-md px-1.5 pb-[3px] capitalize';
const hiddenSelect = 'absolute inset-0 h-full w-full cursor-pointer opacity-0';

const monthNames = Array.from({ length: 12 }, (_, month) =>
  new Date(2026, month, 1).toLocaleString('pt-BR', { month: 'long' }),
);
const weekdays = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

/**
 * A day typed or chosen in the calendar, with the ready choices (`shortcuts`) beside it. It goes inside
 * a `PopoverContent`.
 */
export function DatePickerPanel({
  value,
  choose,
  inputLabel,
  shortcuts,
  named,
  clearable = false,
  last,
}: {
  value: string | null;
  choose: (date: string | null) => void;
  inputLabel: string;
  shortcuts?: ReactNode;
  /** What is typed may also be the name of a shortcut: the day it means. */
  named?: (text: string) => string | undefined;
  clearable?: boolean;
  /** The last day that can be chosen. */
  last?: string;
}) {
  const [today] = useState(() => new Date());
  const [turned, setMonth] = useState(() => (value ? asDate(value) : null));
  const month = turned ?? today;
  const [input, setInput] = useState(shortcuts && value ? formatDay(value) : '');
  const [unread, setUnread] = useState(false);
  const firstYear = Math.min(today.getFullYear() - 10, month.getFullYear());
  const lastYear = Math.max(
    last ? asDate(last).getFullYear() : today.getFullYear() + 20,
    month.getFullYear(),
  );
  const go = (m: number, y = month.getFullYear()) => {
    setMonth(new Date(y, m, 1, 12));
  };
  const selected = value ? asDate(value) : undefined;
  return (
    <div className="flex min-h-0 flex-col-reverse overflow-auto overscroll-contain min-[460px]:flex-row">
      {shortcuts && (
        <div className="border-line flex shrink-0 gap-1 overflow-x-auto border-t py-0.5 min-[460px]:w-[40%] min-[460px]:flex-col min-[460px]:gap-0 min-[460px]:overflow-x-hidden min-[460px]:overflow-y-auto min-[460px]:overscroll-contain min-[460px]:border-t-0 min-[460px]:border-r">
          {shortcuts}
        </div>
      )}
      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="border-line/40 flex h-[46px] items-center gap-1 border-b px-2">
          <input
            aria-label={inputLabel}
            placeholder="Digite uma data"
            className="placeholder:text-ink-faint min-w-0 flex-1 bg-transparent px-2 outline-none"
            value={input}
            onFocus={(e) => e.target.select()}
            aria-invalid={unread}
            autoComplete="off"
            onChange={(e) => {
              setUnread(false);
              setInput(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
              e.preventDefault();
              if (!input.trim()) {
                if (clearable) choose(null);
                return;
              }
              const day = named?.(input) ?? readDay(input);
              if (day && (!last || day <= last)) choose(day);
              else setUnread(true);
            }}
          />
          {clearable && (
            <button
              type="button"
              className={nav}
              aria-label="Limpar data"
              onClick={() => choose(null)}
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        {unread && (
          <p role="alert" className="text-state-error px-3 pt-1 text-xs">
            Escreva o dia como 05/12/2026.
          </p>
        )}
        <div className="mt-2 flex h-7 items-center justify-between gap-0.5 px-2 font-medium">
          <button
            type="button"
            aria-label="Mês anterior"
            className={nav}
            onClick={() => go(month.getMonth() - 1)}
          >
            <ChevronLeft className="size-3.5" />
          </button>
          <label className={cn(combo, '-ml-[3px] w-[102px]')}>
            <span className="truncate">{monthNames[month.getMonth()]}</span>
            <ChevronDown className="text-ink-soft size-3.5 shrink-0" />
            <select
              className={hiddenSelect}
              aria-label="Mês"
              value={month.getMonth()}
              onChange={(e) => go(Number(e.target.value))}
            >
              {monthNames.map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className={cn(combo, 'w-[70px]')}>
            {month.getFullYear()}
            <ChevronDown className="text-ink-soft size-3.5" />
            <select
              className={hiddenSelect}
              aria-label="Ano"
              value={month.getFullYear()}
              onChange={(e) => go(month.getMonth(), Number(e.target.value))}
            >
              {Array.from({ length: lastYear - firstYear + 1 }, (_, i) => (
                <option key={i}>{firstYear + i}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            aria-label="Próximo mês"
            className={nav}
            onClick={() => go(month.getMonth() + 1)}
          >
            <ChevronRight className="size-3.5" />
          </button>
        </div>
        <Calendar
          className="mt-1 w-full bg-transparent px-2"
          mode="single"
          month={month}
          onMonthChange={setMonth}
          hideNavigation
          fixedWeeks
          weekStartsOn={1}
          today={today}
          selected={selected}
          {...(last && { disabled: { after: asDate(last) } })}
          onSelect={(_, day) => choose(isoOf(day))}
          formatters={{ formatWeekdayName: (date) => weekdays[date.getDay()]! }}
          classNames={{
            month_caption: 'sr-only',
            month_grid: 'w-full table-fixed border-collapse',
            weekdays: '',
            weekday: 'text-ink-tertiary h-[21.5px] pb-[1.5px] text-center text-[11px] font-medium',
            day: cn(
              'h-[34px] p-0 text-center [&[data-outside=true]>button]:text-ink-faint [&[data-today=true]>button]:bg-state-no-task-bg [&[data-today=true]>button]:text-state-no-task',
              shortcuts
                ? '[&[data-selected=true]>button]:bg-info-bg [&[data-selected=true]>button]:text-primary'
                : '[&[data-selected=true]>button]:bg-ink [&[data-selected=true]>button]:text-surface',
            ),
            day_button:
              'hover:bg-active focus-visible:ring-ring h-[30px] pointer-coarse:h-10 w-full rounded-md font-medium outline-none focus-visible:ring-1 disabled:pointer-events-none disabled:opacity-35',
          }}
        />
        <div className="flex justify-end px-2 pb-1.5">
          <button
            type="button"
            className="hover:bg-active focus-visible:ring-ring h-7 rounded-md px-1.5 font-medium outline-none focus-visible:ring-1"
            // Only shows the month: the day is chosen in it.
            onClick={() => setMonth(today)}
          >
            Hoje
          </button>
        </div>
      </div>
    </div>
  );
}
