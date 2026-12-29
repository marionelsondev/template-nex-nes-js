import { asDate } from '@/lib/calendar-date';
import { dateShortcuts, todayISO } from '../dates';
import { valueOf } from '../values';
import { RemoveButton } from './list-parts';
import { Month } from './month';
import { cursorAtEnd } from './text-editor';
import type { EditorProps } from './types';

/** A day: by a shortcut, on the calendar, or typed, which goes on as it is. */
export function DateEditor({ field, value, draft, onDraft, onPick, problem }: EditorProps) {
  const today = todayISO();
  return (
    <div className="flex h-[348px] max-h-(--radix-popper-available-height) w-[438px] max-w-full max-[459px]:h-auto max-[459px]:flex-col-reverse">
      <div className="border-line flex w-[179px] shrink-0 flex-col gap-1 overflow-y-auto border-r p-[5px] max-[459px]:w-full max-[459px]:flex-row max-[459px]:overflow-x-auto max-[459px]:border-t max-[459px]:border-r-0">
        {dateShortcuts(today).map(({ id, label, date }) => (
          <button
            key={id}
            type="button"
            tabIndex={-1}
            onClick={() => onPick(date)}
            className="text-small text-ink hover:bg-active h-[30px] shrink-0 rounded-lg px-2.5 text-left font-medium"
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="border-line flex h-[46px] shrink-0 items-center gap-1 border-b pr-2.5 pl-4">
          <input
            aria-label={field.label}
            {...problem}
            autoFocus
            autoComplete="off"
            placeholder="Digite uma data"
            value={typeof draft === 'string' ? draft : ''}
            onFocus={cursorAtEnd}
            onChange={({ target }) => onDraft(target.value || null)}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowDown') return;
              event.preventDefault();
              event.currentTarget
                .closest('[data-slot=field-editor]')
                ?.querySelector<HTMLElement>('[data-slot=calendar] button[tabindex="0"]')
                ?.focus();
            }}
            className="text-small text-ink placeholder:text-ink-faint min-w-0 flex-1 bg-transparent outline-none"
          />
          {!field.required && draft !== null && (
            <RemoveButton label={`Limpar ${field.label}`} onClick={() => onPick(null)} />
          )}
        </div>
        <Month day={value ? valueOf('date', value) : null} today={asDate(today)} onPick={onPick} />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => onPick(today)}
          className="text-small text-ink hover:bg-active mt-auto mr-2 mb-1 h-7 self-end rounded-md px-2 font-medium"
        >
          Hoje
        </button>
      </div>
    </div>
  );
}
