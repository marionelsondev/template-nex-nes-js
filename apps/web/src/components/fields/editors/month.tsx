import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Calendar } from '@/components/ui/calendar';
import { asDate, isoOf } from '@/lib/calendar-date';
import { isCalendarDate } from '../dates';

const step =
  'text-ink-tertiary hover:bg-active hover:text-ink focus-visible:ring-ring grid size-6 shrink-0 place-items-center rounded-md outline-none focus-visible:ring-2';
const combo =
  'hover:bg-active focus-within:ring-ring relative flex h-7 min-w-0 items-center gap-2 rounded-md px-1.5 font-medium capitalize focus-within:ring-2';

/** A month to choose a day from. The week starts on Monday. */
export function Month({
  day: given,
  today,
  onPick,
}: {
  /** What was typed and is not a day yet chooses none. */
  day: string | null;
  today: Date;
  onPick: (day: string) => void;
}) {
  const day = given && isCalendarDate(given) ? given : null;
  const [month, setMonth] = useState(() => (day ? asDate(day) : today));
  const go = (number: number, year = month.getFullYear()) =>
    setMonth(new Date(year, number, 1, 12));
  const name = (number: number) =>
    new Date(2026, number, 1).toLocaleString('pt-BR', { month: 'long' });
  const years = [
    Math.min(today.getFullYear() - 100, month.getFullYear()),
    Math.max(today.getFullYear() + 20, month.getFullYear()),
  ] as const;
  return (
    <div className="text-small text-ink">
      <div className="flex h-10 items-center justify-between px-1.5">
        <button
          type="button"
          aria-label="Mês anterior"
          className={step}
          onClick={() => go(month.getMonth() - 1)}
        >
          <ChevronLeft aria-hidden className="size-3.5" />
        </button>
        <label className={combo}>
          <span className="truncate">{name(month.getMonth())}</span>
          <ChevronDown aria-hidden className="text-ink-soft size-3.5 shrink-0" />
          <select
            aria-label="Mês"
            className="absolute inset-0 w-full cursor-pointer opacity-0"
            value={month.getMonth()}
            onChange={({ target }) => go(Number(target.value))}
          >
            {Array.from({ length: 12 }, (_, number) => (
              <option key={number} value={number}>
                {name(number)}
              </option>
            ))}
          </select>
        </label>
        <label className={combo}>
          {month.getFullYear()}
          <ChevronDown aria-hidden className="text-ink-soft size-3.5 shrink-0" />
          <select
            aria-label="Ano"
            className="absolute inset-0 w-full cursor-pointer opacity-0"
            value={month.getFullYear()}
            onChange={({ target }) => go(month.getMonth(), Number(target.value))}
          >
            {Array.from({ length: years[1] - years[0] + 1 }, (_, index) => (
              <option key={index}>{years[0] + index}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          aria-label="Próximo mês"
          className={step}
          onClick={() => go(month.getMonth() + 1)}
        >
          <ChevronRight aria-hidden className="size-3.5" />
        </button>
      </div>
      <Calendar
        className="w-full bg-transparent px-1"
        mode="single"
        month={month}
        onMonthChange={setMonth}
        hideNavigation
        fixedWeeks
        weekStartsOn={1}
        today={today}
        selected={day ? asDate(day) : undefined}
        onSelect={(_, chosen) => onPick(isoOf(chosen))}
        formatters={{
          formatWeekdayName: (date) => date.toLocaleString('pt-BR', { weekday: 'narrow' }),
        }}
        classNames={{
          month_caption: 'sr-only',
          month_grid: 'w-full table-fixed border-collapse',
          weekdays: '',
          weekday: 'text-ink-tertiary h-6 text-center text-[11px] font-medium',
          day: 'h-[34px] p-0 text-center [&[data-outside=true]>button]:text-ink-faint [&[data-today=true]>button]:bg-state-no-task-bg [&[data-today=true]>button]:text-state-no-task [&[data-selected=true]>button]:bg-ink [&[data-selected=true]>button]:text-surface [&[data-selected=true]>button]:font-medium',
          day_button:
            'hover:bg-active focus-visible:ring-ring h-[30px] pointer-coarse:h-10 w-full rounded-md outline-none focus-visible:ring-2',
        }}
      />
    </div>
  );
}
