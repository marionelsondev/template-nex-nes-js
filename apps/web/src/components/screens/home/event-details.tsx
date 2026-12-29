import { ChevronLeft } from 'lucide-react';
import { NameAvatar } from '@/components/base/name-avatar';
import { asDate } from '@/lib/calendar-date';
import { cn } from '@/lib/utils';
import type { MockEvent } from '@/mock/agenda';
import { people } from '@/mock/people';
import { capital, longDay } from '../days';

export const eventTime = ({ start, end }: MockEvent) =>
  start ? [start, end].filter(Boolean).join(' – ') : 'Dia inteiro';

/** An event inside the panel, in place of the timeline. */
export function EventDetails({
  event,
  date,
  onBack,
}: {
  event: MockEvent;
  date: string;
  onBack: () => void;
}) {
  const invited = people.filter(({ id }) => event.people.includes(id));
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-[18px] pb-5">
      <button
        type="button"
        autoFocus
        onClick={onBack}
        className="text-ink-soft hover:text-ink focus-visible:ring-ring flex items-center gap-2 rounded-md text-[13px] outline-none focus-visible:ring-2"
      >
        <ChevronLeft aria-hidden="true" className="size-3.5" />
        Voltar
      </button>
      <div className="mt-[14px] flex items-start gap-3">
        <span
          aria-hidden="true"
          className="bg-surface-sunken flex size-8 shrink-0 flex-col items-center justify-center rounded-md leading-none"
        >
          <span className="text-support text-[8px] font-semibold uppercase">
            {asDate(date).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}
          </span>
          <span className="text-ink mt-0.5 text-[13px] leading-3.5 font-medium">
            {Number(date.slice(-2))}
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-ink text-base leading-5 font-medium break-words">{event.title}</h2>
          <p className="text-ink-tertiary text-xs leading-5 tabular-nums">
            {[capital(longDay(date)), eventTime(event), event.place].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>
      <h3 className="text-ink-tertiary mt-7 text-[13px] leading-5">Resumo</h3>
      <p
        className={cn(
          'mt-1.5 text-[13px] leading-5 break-words',
          event.notes ? 'text-ink-soft' : 'text-ink-tertiary',
        )}
      >
        {event.notes || 'Nada anotado ainda.'}
      </p>
      <h3 className="text-ink-tertiary mt-[26px] text-[13px] leading-5">
        Participantes {invited.length}
      </h3>
      <ul className="mt-2 space-y-2">
        {invited.map(({ id, name, email }) => (
          <li key={id} className="flex items-center gap-2.5">
            <NameAvatar name={name} seed={id} className="size-7 rounded-lg text-xs" />
            <span className="min-w-0">
              <span className="text-ink block truncate text-[13px] leading-[18px] font-medium">
                {name}
              </span>
              <span className="text-ink-tertiary block truncate text-xs">{email}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
