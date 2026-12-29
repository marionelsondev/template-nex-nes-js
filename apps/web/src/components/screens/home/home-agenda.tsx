'use client';

import { Calendar, ChevronLeft, ChevronRight, SquareCheck } from 'lucide-react';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { RecordLink } from '@/components/base/record-link';
import { cn } from '@/lib/utils';
import { events, type MockEvent } from '@/mock/agenda';
import { projectName } from '@/mock/projects';
import { addDays, daysBetween, longDay } from '../days';
import { asDate } from '@/lib/calendar-date';
import { EventDetails, eventTime } from './event-details';
import { HomeTasks } from './home-tasks';
import { SLOT_HEIGHT, timelineSlots } from './timeline';
import { useNow } from './use-now';

const control =
  'text-ink-tertiary hover:text-ink hover:bg-surface-subtle grid size-7 pointer-coarse:size-10 shrink-0 place-items-center rounded-lg';
const tab =
  'inline-flex h-7.5 items-center gap-1 rounded-full border border-transparent px-[11px] text-[13px] leading-5 font-medium text-ink-tertiary hover:text-ink aria-pressed:border-line/50 aria-pressed:text-ink';
const weekdays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
/** The first hour mark in view when the day has neither "now" nor events. */
const MORNING_HOUR = 8;

/** Monday to Sunday of the week that contains `date`. */
function weekDates(date: string) {
  const monday = addDays(date, -((asDate(date).getDay() + 6) % 7));
  return weekdays.map((_, index) => addDays(monday, index));
}

/** A soft block without outline, dimmed once it is over. The whole block opens the event here. */
function EventCard({
  event,
  past = false,
  onOpen,
  ...rest
}: {
  event: MockEvent;
  past?: boolean;
  onOpen: (event: MockEvent) => void;
} & ComponentProps<'article'>) {
  return (
    <article
      {...rest}
      className={cn(
        'bg-surface-subtle hover:bg-active relative min-w-0 rounded-md px-4 py-3',
        past && 'opacity-60 hover:opacity-100',
      )}
    >
      <button
        type="button"
        onClick={() => onOpen(event)}
        className="text-ink focus-visible:after:ring-ring block w-full text-left text-[13px] leading-[18px] font-medium break-words outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2"
      >
        {event.title}
      </button>
      <p className="text-ink-tertiary mt-1.5 flex items-center gap-2 text-[13px] leading-[18px] tabular-nums">
        <Calendar aria-hidden="true" className="size-3.5 shrink-0" />
        {eventTime(event)}
      </p>
      {event.projectId && (
        <RecordLink
          href={`/board?open=${event.projectId}`}
          className="text-primary relative z-10 mt-2 block w-fit max-w-full truncate text-[13px] hover:underline"
        >
          {projectName(event.projectId)}
        </RecordLink>
      )}
    </article>
  );
}

/** Beside the page: the day, hour by hour, or the tasks of today. */
export function HomeAgenda({ today, onClose }: { today: string; onClose: () => void }) {
  const [calendar, setCalendar] = useState(true);
  const [date, setDate] = useState(today);
  const [opened, open] = useState<MockEvent | null>(null);
  // Another day always starts on its timeline.
  const select = (day: string) => {
    open(null);
    setDate(day);
  };
  const now = useNow();
  const isToday = date === today;
  const ofDay = events
    .filter(({ dayIn }) => dayIn === daysBetween(today, date))
    .sort((one, other) => (one.start ?? '').localeCompare(other.start ?? ''));
  const allDay = ofDay.filter(({ start }) => !start);
  const slots = timelineSlots(ofDay, isToday ? now : null);
  const isPast = ({ end }: MockEvent) => date < today || (isToday && !!now && !!end && end <= now);
  // Open each day near what matters: now, the first event, or the start of the morning.
  const focus = isToday && now ? 'now' : (ofDay.find(({ start }) => start)?.id ?? 'morning');

  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = scroller.current;
    const target = box?.querySelector<HTMLElement>('[data-agenda-focus]');
    if (box && target) box.scrollTop = Math.max(0, target.offsetTop - box.clientHeight / 3);
  }, [date, focus, calendar, opened]);

  return (
    <aside
      aria-label="Calendário e tarefas"
      className="bg-surface flex min-h-0 w-full shrink-0 flex-col rounded-2xl max-lg:h-[520px] lg:w-[min(34vw,420px)]"
    >
      <header className="flex shrink-0 flex-wrap items-center gap-1.5 p-3 pt-[11px] pb-[13px] pl-[10.5px]">
        <button
          type="button"
          className={tab}
          aria-pressed={calendar}
          onClick={() => setCalendar(true)}
        >
          <Calendar aria-hidden className="size-4" />
          <span className="mb-0.5">Calendário</span>
        </button>
        <button
          type="button"
          className={tab}
          aria-pressed={!calendar}
          onClick={() => setCalendar(false)}
        >
          <SquareCheck aria-hidden className="size-4 [&_rect]:[rx:6px]" />
          <span className="mb-0.5">Tarefas</span>
        </button>
        <button
          type="button"
          className={cn(control, 'ml-auto')}
          aria-label="Recolher o calendário"
          onClick={onClose}
        >
          <ChevronRight className="size-4" />
        </button>
      </header>
      {!calendar ? (
        <HomeTasks today={today} />
      ) : (
        <>
          <div className="border-line/50 flex shrink-0 items-center border-b px-2 pt-3.5 pb-4 sm:px-3">
            <button
              type="button"
              className={control}
              aria-label="Semana anterior"
              onClick={() => select(addDays(date, -7))}
            >
              <ChevronLeft className="size-3.5" />
            </button>
            <div className="grid min-w-0 flex-1 grid-cols-7">
              {weekDates(date).map((day, index) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => select(day)}
                  aria-label={longDay(day)}
                  aria-pressed={day === date}
                  aria-current={day === today ? 'date' : undefined}
                  className="group text-ink-tertiary hover:text-ink aria-pressed:text-ink flex flex-col items-center gap-1 text-[10px] leading-4"
                >
                  <span className="tracking-wide uppercase group-aria-pressed:font-semibold">
                    {weekdays[index]}
                  </span>
                  <span className="group-aria-pressed:bg-ink group-aria-pressed:text-surface group-aria-[current=date]:text-primary group-aria-pressed:group-aria-[current=date]:text-surface grid size-7 place-items-center rounded-full text-[12px]">
                    {Number(day.slice(-2))}
                  </span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className={control}
              aria-label="Próxima semana"
              onClick={() => select(addDays(date, 7))}
            >
              <ChevronRight className="size-3.5" />
            </button>
          </div>
          {opened ? (
            <EventDetails event={opened} date={date} onBack={() => open(null)} />
          ) : (
            <>
              <h2 className="sr-only">Compromissos de {longDay(date)}</h2>
              <div className="shrink-0 space-y-2 px-4 pt-3 empty:hidden">
                {allDay.map((event) => (
                  <EventCard key={event.id} event={event} past={date < today} onOpen={open} />
                ))}
                {!ofDay.length && (
                  <p role="status" className="text-ink-tertiary text-center text-[12px]">
                    Nenhum compromisso neste dia
                  </p>
                )}
              </div>
              <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto px-4 py-5">
                {slots.map(({ hour, rows }) => (
                  <div
                    key={hour}
                    className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-3"
                    style={{ minHeight: SLOT_HEIGHT }}
                    data-agenda-focus={
                      focus === 'morning' && hour === MORNING_HOUR ? '' : undefined
                    }
                  >
                    <p className="text-ink-tertiary flex h-4 items-center gap-2 text-[11px] leading-4 whitespace-nowrap tabular-nums">
                      {String(hour).padStart(2, '0')}:00
                      <span aria-hidden="true" className="bg-line h-px min-w-2 flex-1" />
                    </p>
                    <div className="flex min-w-0 flex-col pb-3">
                      {rows.map((row) =>
                        row.event ? (
                          <EventCard
                            key={row.event.id}
                            event={row.event}
                            past={isPast(row.event)}
                            onOpen={open}
                            style={{ marginTop: row.gap }}
                            data-agenda-focus={focus === row.event.id ? '' : undefined}
                          />
                        ) : (
                          <p
                            key="now"
                            data-agenda-focus=""
                            aria-label={`Agora, ${row.time}`}
                            className="text-support flex h-4 items-center gap-2 text-[11px] leading-4 font-medium tabular-nums"
                            style={{ marginTop: row.gap }}
                          >
                            <span aria-hidden="true" className="bg-support size-2 rounded-full" />
                            <span aria-hidden="true" className="bg-support h-px flex-1" />
                            {row.time}
                          </p>
                        ),
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </aside>
  );
}
