'use client';

import { Clock, UserRound, UserRoundX, X } from 'lucide-react';
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { DatePickerPanel } from '@/components/base/date-picker-panel';
import { NameAvatar } from '@/components/base/name-avatar';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { asDate } from '@/lib/calendar-date';
import { cn } from '@/lib/utils';
import { people } from '@/mock/people';
import type { TaskPriority, TaskType } from '@/mock/tasks';
import { addDays } from '../days';
import { PriorityIcon, priorityNames, TaskTypeGlyph, typeNames } from './task-looks';

/** The edge of what is chosen in the window of a task. */
export const edge = 'border border-[light-dark(var(--color-line-normal),var(--color-line-strong))]';
const control =
  edge +
  ' hover:text-ink focus-visible:ring-ring text-ink-soft inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-2';
const menuMotion = 'duration-150 data-open:zoom-in-98 data-closed:zoom-out-98';

/** Up and down go through the options of a menu, from the first to the last and around. */
function moveFocus(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  const options = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-option]')];
  const now = options.indexOf(document.activeElement as HTMLElement);
  const step = event.key === 'ArrowDown' ? 1 : -1;
  options[(now + step + options.length) % options.length]?.focus();
}

function ChoiceMenu({
  label,
  choices,
  value,
  select,
}: {
  label: string;
  choices: { key: string; name: string; icon: ReactNode }[];
  value: string;
  select: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const chosen = choices.find(({ key }) => key === value) ?? choices[0]!;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-haspopup="listbox"
          aria-label={`${label} · ${chosen.name}`}
          title={`${label} · ${chosen.name}`}
          className={control}
        >
          {chosen.icon}
        </button>
      </PopoverTrigger>
      <PopoverContent
        role="listbox"
        aria-label={label}
        side="top"
        align="center"
        className={cn(
          'border-line bg-elevated shadow-panel flex max-h-[var(--radix-popover-content-available-height)] w-[200px] flex-col gap-0.5 overflow-y-auto rounded-xl p-[5px] text-[13px] font-medium',
          menuMotion,
        )}
        onKeyDown={moveFocus}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement)
            .querySelector<HTMLElement>('[aria-selected=true]')
            ?.focus();
        }}
      >
        {choices.map(({ key, name, icon }) => (
          <button
            key={key}
            type="button"
            role="option"
            aria-selected={key === chosen.key}
            data-option
            // One highlight only: the one under the mouse is the one of the keyboard.
            onMouseMove={(event) => event.currentTarget.focus({ preventScroll: true })}
            onClick={() => {
              select(key);
              setOpen(false);
            }}
            className="focus:bg-menu-active flex h-[30px] w-full shrink-0 items-center gap-2 rounded-md px-2.5 text-left outline-none"
          >
            <span className="text-ink-soft grid size-4 shrink-0 place-items-center">{icon}</span>
            <span className="truncate">{name}</span>
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

export function OwnerPicker({
  value,
  change,
}: {
  value: string;
  change: (ownerId: string) => void;
}) {
  return (
    <ChoiceMenu
      label="Responsável"
      value={value}
      choices={[
        {
          key: '',
          name: 'Ninguém',
          icon: value ? <UserRoundX className="size-4" /> : <UserRound className="size-4" />,
        },
        ...people.map(({ id, name }) => ({
          key: id,
          name,
          icon: <NameAvatar name={name} seed={id} className="size-5 rounded-[40%] text-[10px]" />,
        })),
      ]}
      select={change}
    />
  );
}

export function PriorityPicker({
  value,
  change,
}: {
  value: TaskPriority;
  change: (priority: TaskPriority) => void;
}) {
  return (
    <ChoiceMenu
      label="Prioridade"
      value={value}
      choices={(Object.keys(priorityNames) as TaskPriority[]).map((key) => ({
        key,
        name: priorityNames[key],
        icon: <PriorityIcon priority={key} />,
      }))}
      select={(key) => change(key as TaskPriority)}
    />
  );
}

export function TypePicker({
  value,
  change,
}: {
  value: TaskType | null;
  change: (type: TaskType | null) => void;
}) {
  const glyph = 'size-3.5 [stroke-width:2]';
  return (
    <ChoiceMenu
      label="Tipo"
      value={value ?? ''}
      choices={[
        {
          key: '',
          name: 'Sem tipo',
          icon: <TaskTypeGlyph type={null} className={cn(glyph, 'text-ink-tertiary')} />,
        },
        ...(Object.keys(typeNames) as TaskType[]).map((key) => ({
          key,
          name: typeNames[key],
          icon: <TaskTypeGlyph type={key} className={glyph} />,
        })),
      ]}
      select={(key) => change((key || null) as TaskType | null)}
    />
  );
}

export interface TaskSchedule {
  date: string | null;
  time: string | null;
}

function scheduleLabel({ date, time }: TaskSchedule, today: string): string {
  if (!date) return 'Data';
  const day =
    date === today
      ? 'Hoje'
      : date === addDays(today, 1)
        ? 'Amanhã'
        : asDate(date).toLocaleDateString('pt-BR', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          });
  return time ? `${day}, ${time}` : day;
}

export function SchedulePicker({
  value,
  today,
  change,
}: {
  value: TaskSchedule;
  today: string;
  change: (value: TaskSchedule) => void;
}) {
  const [open, setOpen] = useState(false);
  const { date, time } = value;
  const label = scheduleLabel(value, today);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/* The calendar opens over the middle of the whole button, its "x" included. */}
      <PopoverAnchor asChild>
        <div
          className={cn(
            edge,
            'has-focus-visible:ring-ring inline-flex h-[30px] max-w-full min-w-0 items-center gap-1 rounded-full pl-2.5 font-medium has-focus-visible:ring-2',
            date ? 'pr-3' : 'pr-2.5',
          )}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                'flex h-full min-w-0 items-center gap-1 outline-none',
                !date && 'text-ink-tertiary',
              )}
              title={label}
            >
              <Clock className="mx-px size-3.5 shrink-0" />
              <span className="mb-0.5 truncate">{label}</span>
            </button>
          </PopoverTrigger>
          <PopoverContent
            side="top"
            align="center"
            collisionPadding={8}
            sideOffset={10}
            className="border-line bg-elevated shadow-panel max-h-[var(--radix-popover-content-available-height)] w-[260px] overflow-y-auto rounded-xl p-0 text-[13px] font-medium duration-150 data-open:zoom-in-98 data-closed:zoom-out-98"
          >
            <DatePickerPanel
              key={date}
              value={date}
              inputLabel="Digite uma data"
              choose={(day) => {
                change({ date: day, time });
                // A first day may still want a time.
                if (date) setOpen(false);
              }}
            />
            <label className="border-line/40 text-ink-soft flex h-[45px] items-center gap-2 border-t px-2 text-xs font-normal">
              Hora
              <input
                type="time"
                value={time ?? ''}
                onChange={(event) =>
                  change({ date: date ?? today, time: event.target.value || null })
                }
                className="border-line-strong text-ink focus-visible:ring-ring h-7 rounded-md border bg-transparent px-1.5 text-[13px] font-medium outline-none focus-visible:ring-1"
              />
            </label>
          </PopoverContent>
          {date && (
            <button
              type="button"
              aria-label="Tirar a data"
              className="text-ink-faint hover:text-ink focus-visible:text-ink grid size-3.5 shrink-0 place-items-center outline-none"
              onClick={() => change({ date: null, time: null })}
            >
              <X className="size-[13px]" />
            </button>
          )}
        </div>
      </PopoverAnchor>
    </Popover>
  );
}
