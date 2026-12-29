'use client';
import { matches } from '@/lib/matches';
import { cn } from '@/lib/utils';
import { ChevronDown, Search } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';

const pill =
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full h-[30px] px-2.5 text-[13px] font-medium leading-none disabled:opacity-30 transition-colors focus-visible:outline-2 focus-visible:outline-ring [&_svg]:size-3.5';
export const secondary = cn(pill, 'text-ink border border-line-strong hover:bg-selection');
const control =
  'min-w-0 w-full h-10 rounded-md px-2.5 border border-line-normal bg-transparent text-[13px] text-ink placeholder:text-ink-tertiary outline-none focus:border-ink-tertiary aria-invalid:border-state-error';

export function CatalogSwitch({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={value}
      disabled={disabled}
      onClick={() => onChange(!value)}
      className={cn(
        'w-8 h-5 shrink-0 rounded-full p-[3px] transition-colors',
        value ? 'bg-ink' : 'bg-line-strong',
      )}
    >
      <span
        className={cn(
          'block size-3.5 rounded-full bg-popover transition-transform',
          value && 'translate-x-3',
        )}
      />
    </button>
  );
}

type Choice<T extends string> = { value: T; label: string; icon?: ReactNode; badge?: string };
export function CatalogSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  searchLabel,
  placeholder,
  renderValue,
  width = 200,
  disabled,
}: {
  label: string;
  value: T;
  options: Choice<T>[];
  onChange: (next: T) => void;
  searchLabel?: string;
  /** Shown while no option is chosen. */
  placeholder?: string;
  renderValue?: ReactNode;
  width?: number;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [term, setTerm] = useState('');
  const current = options.find((o) => o.value === value);
  const filtered = options.filter((opt) => matches(`${opt.label} ${opt.value}`, term));
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setTerm('');
      }}
    >
      <PopoverTrigger
        disabled={disabled}
        aria-label={label}
        role="combobox"
        aria-expanded={open}
        className={cn(
          control,
          'flex items-center justify-between gap-1.5 rounded-lg px-2 text-left font-medium hover:bg-selection disabled:opacity-60',
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {renderValue ?? (
            <>
              {current?.icon}
              <span className={cn('truncate', !current && 'text-ink-tertiary')}>
                {current?.label ?? placeholder}
              </span>
            </>
          )}
        </span>
        <ChevronDown className="size-3.5 shrink-0 text-ink-soft" />
      </PopoverTrigger>
      <PopoverContent
        aria-label={label}
        align="center"
        collisionPadding={8}
        className="p-1 rounded-2xl shadow-lg border-line flex flex-col max-h-[min(316px,var(--radix-popover-content-available-height))] max-w-[calc(100vw-16px)]"
        style={{ width }}
        onKeyDown={(e) => {
          const buttons = Array.from(
            e.currentTarget.querySelectorAll<HTMLButtonElement>('button[role=option]'),
          );
          if (!buttons.length) return;
          const i = buttons.indexOf(e.target as HTMLButtonElement);
          if (e.key === 'Enter' && i < 0) {
            e.preventDefault();
            buttons[0]?.click();
          }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            buttons[
              i < 0
                ? e.key === 'ArrowDown'
                  ? 0
                  : buttons.length - 1
                : (i + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
            ]?.focus();
          }
        }}
      >
        {searchLabel && (
          <label className="flex gap-2 px-2.5 items-center h-10 shrink-0 text-ink-tertiary">
            <Search className="size-3.5 shrink-0" />
            <input
              autoComplete="off"
              className="min-w-0 outline-none text-ink placeholder:text-ink-tertiary text-[13px]"
              aria-label={searchLabel}
              placeholder={searchLabel}
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
          </label>
        )}
        <div
          role="listbox"
          aria-label={label}
          className="overflow-y-auto min-h-0 overscroll-contain space-y-0.5"
        >
          {filtered.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={opt.value === value}
              className="w-full flex items-center text-left gap-2 rounded-lg hover:bg-selection focus-visible:bg-selection outline-none aria-selected:bg-selection min-h-[30px] py-1 px-2.5 text-[13px] font-medium"
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
                setTerm('');
              }}
            >
              {opt.icon}
              <span className="min-w-0 flex-1">{opt.label}</span>
              {opt.badge && (
                <span className="text-[10px] text-ink-soft bg-surface-sunken font-semibold rounded px-1.5 py-0.5">
                  {opt.badge}
                </span>
              )}
            </button>
          ))}
          {!filtered.length && (
            <p className="text-ink-tertiary text-center text-xs py-3">Nenhum resultado</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
