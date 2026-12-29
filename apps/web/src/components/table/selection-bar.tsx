'use client';

import type { LucideIcon } from 'lucide-react';
import { Check, X } from 'lucide-react';
import {
  useState,
  type ComponentProps,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { formatNumber } from '../fields';

const button =
  'focus-visible:ring-ring relative flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-full opacity-80 outline-none hover:opacity-100 focus-visible:ring-2';
const pill =
  'bg-bar-line focus-visible:ring-ring relative flex h-8 shrink-0 items-center rounded-full px-3 font-medium whitespace-nowrap tabular-nums outline-none focus-visible:ring-2';

/** What a button of the bar says when the pointer is over it. */
function Hint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent sideOffset={10}>{label}</TooltipContent>
    </Tooltip>
  );
}

/** A round button of the bar. It can also be the trigger of a menu (`asChild`). */
export function SelectionAction({
  label,
  hint = label,
  text,
  icon: Icon,
  blocked = false,
  className,
  onClick,
  ...props
}: {
  label: string;
  /** Said over it in place of the name: how many it is for, or why it cannot be used. */
  hint?: string | undefined;
  /** Said on the button itself. */
  text?: string | undefined;
  icon: LucideIcon;
  /** It does nothing now, and the hint says why. */
  blocked?: boolean | undefined;
} & ComponentProps<'button'>) {
  return (
    <Hint label={hint}>
      <button
        type="button"
        aria-label={label}
        aria-disabled={blocked || undefined}
        {...props}
        onClick={blocked ? undefined : onClick}
        className={cn(
          button,
          'data-[state=open]:bg-bar-line data-[state=open]:opacity-100 disabled:pointer-events-none disabled:opacity-30 aria-disabled:cursor-default aria-disabled:opacity-30',
          text && 'px-2.5 font-medium whitespace-nowrap',
          className,
        )}
      >
        <Icon aria-hidden="true" className="size-4" />
        {text}
      </button>
    </Hint>
  );
}

/** The same button while the bar is being changed: it is dragged, and pressing it takes it out. */
export function EditedAction({
  label,
  text,
  icon: Icon,
  onRemove,
  onStep,
  ...props
}: {
  label: string;
  text?: string | undefined;
  icon: LucideIcon;
  onRemove: () => void;
  /** One place to the left or to the right. */
  onStep: (by: -1 | 1) => void;
} & ComponentProps<'button'>) {
  return (
    <button
      type="button"
      aria-label={`Tirar da barra: ${label}`}
      aria-describedby="bar-edit-help"
      title={label}
      {...props}
      onClick={(event) => {
        // The next button takes the focus of the one that leaves.
        (event.currentTarget.nextElementSibling as HTMLElement | null)?.focus();
        onRemove();
      }}
      onKeyDown={(event) => {
        const by = { ArrowLeft: -1 as const, ArrowRight: 1 as const }[event.key];
        if (!by) return;
        event.preventDefault();
        onStep(by);
      }}
      className={cn(
        button,
        'bg-bar-line cursor-grab opacity-100 data-dragging:opacity-40',
        text && 'px-2.5 font-medium whitespace-nowrap',
      )}
    >
      <Icon aria-hidden="true" className="size-4" />
      {text}
      <span
        aria-hidden="true"
        className="bg-[color-mix(in_srgb,var(--color-bar-ink)_55%,var(--color-bar))] text-bar absolute -top-1 -right-1 grid size-[18px] place-items-center rounded-full"
      >
        <span className="h-[1.5px] w-2 rounded-full bg-current" />
      </span>
    </button>
  );
}

/** The arrows walk through the buttons, as in any bar of tools. */
function walk(event: KeyboardEvent<HTMLElement>) {
  const step = { ArrowRight: 1, ArrowLeft: -1, Home: -Infinity, End: Infinity }[event.key];
  const target = event.target as HTMLElement;
  if (!step || event.defaultPrevented || !event.currentTarget.contains(target)) return;
  const all = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled)')];
  const to = all.indexOf(target.closest('button')!) + step;
  event.preventDefault();
  all[Math.min(Math.max(to, 0), all.length - 1)]?.focus();
}

/**
 * What can be done with the selected rows, at the bottom of the page (`data-slot="page"`). The same
 * colors in both themes.
 */
export function SelectionBar({
  count,
  onClear,
  first,
  all,
  progress,
  onDone,
  children,
}: {
  count: number;
  onClear: () => void;
  /** The first thing to do with them. Its text says how many, in place of the count. */
  first?: { label: string; onClick: () => void } | undefined;
  /** Chooses the ones of the list that are not on the screen yet. */
  all?: { label: string; busy: boolean; onClick: () => void } | undefined;
  /** How far a change of many records went, in place of the count. */
  progress?: string | null | undefined;
  /** The bar is being changed: this keeps it as it is. */
  onDone?: (() => void) | undefined;
  /** `SelectionAction`, one for each thing this person can do. */
  children?: ReactNode;
}) {
  /** The background that slides from one button to the next. */
  const [under, setUnder] = useState<{ left: number; width: number } | null>(null);
  if (count === 0) return null;
  const follow = (event: PointerEvent | FocusEvent) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('button');
    // A menu of the bar is drawn elsewhere, but its events come through here too.
    if (target && event.currentTarget.contains(target))
      setUnder({ left: target.offsetLeft, width: target.offsetWidth });
  };
  const countText = count === 1 ? '1 selecionado' : `${formatNumber(count)} selecionados`;
  const Close = onDone ? Check : X;
  return (
    <TooltipProvider>
      <div
        data-slot="selection-bar"
        className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 absolute bottom-[15px] left-1/2 z-30 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-[3px] duration-200"
      >
        <div
          role="toolbar"
          aria-label="Ações da seleção"
          onPointerOver={follow}
          onFocus={follow}
          onPointerLeave={() => setUnder(null)}
          onKeyDown={walk}
          className="bg-bar border-bar-line text-bar-ink shadow-panel relative flex h-[45px] min-w-0 items-center gap-1 overflow-x-auto rounded-full border px-1.5 text-[13px]"
        >
          {under && !onDone ? (
            <span
              aria-hidden="true"
              style={under}
              className="bg-bar-line absolute h-8 rounded-full transition-[left,width] duration-[280ms] ease-[cubic-bezier(.4,0,.2,1)]"
            />
          ) : null}
          {first && !progress ? (
            <Hint label={countText}>
              <button
                type="button"
                disabled={!!onDone}
                onClick={first.onClick}
                className={cn(pill, 'disabled:opacity-40')}
              >
                {first.label}
              </button>
            </Hint>
          ) : null}
          {onDone ? (
            <span id="bar-edit-help" className="sr-only">
              As setas mudam o lugar.
            </span>
          ) : null}
          <span role="status" className={first && !progress ? 'sr-only' : pill}>
            {progress ?? countText}
          </span>
          {all && !onDone ? (
            <button
              type="button"
              disabled={all.busy}
              onClick={all.onClick}
              className={cn(button, 'px-2.5 font-medium whitespace-nowrap disabled:opacity-30')}
            >
              {all.label}
            </button>
          ) : null}
          {children ? (
            <>
              <span aria-hidden="true" className="bg-bar-ink/20 mx-1 h-4 w-px shrink-0" />
              {children}
            </>
          ) : null}
        </div>
        <button
          type="button"
          aria-label={onDone ? 'Guardar a barra' : 'Limpar a seleção'}
          onClick={onDone ?? onClear}
          className="bg-bar border-bar-line text-bar-ink shadow-panel focus-visible:ring-ring group relative grid size-[37px] shrink-0 place-items-center rounded-full border outline-none focus-visible:ring-2"
        >
          {/* What joins it to the bar: it covers the two borders and draws one on each side. */}
          <svg
            aria-hidden="true"
            viewBox="-6 -16 14 32"
            className="fill-bar stroke-bar-line pointer-events-none absolute top-1/2 -left-2.5 h-8 w-3.5 -translate-y-1/2"
          >
            <path
              stroke="none"
              d="M-5.1-14.2C-1.6-9.9-.9-7.4 2.1-7.4S4.9-8.9 7.1-11.6V11.6C4.9 8.9 5.1 7.4 2.1 7.4S-1.6 9.9-5.1 14.2Z"
            />
            <path
              fill="none"
              d="M-5.1-14.2C-1.6-9.9-.9-7.4 2.1-7.4S4.9-8.9 7.1-11.6M7.1 11.6C4.9 8.9 5.1 7.4 2.1 7.4S-1.6 9.9-5.1 14.2"
            />
          </svg>
          <span
            className={cn(
              'grid size-7 place-items-center rounded-full',
              onDone ? 'bg-bar-ink text-bar' : 'opacity-60 group-hover:opacity-100',
            )}
          >
            <Close aria-hidden="true" className="size-4" />
          </span>
        </button>
      </div>
    </TooltipProvider>
  );
}
