'use client';

import {
  ChevronDown,
  ChevronUp,
  ChevronsRight,
  Maximize2,
  Minimize2,
  type LucideIcon,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** A button of the top of the panel. */
export function PanelButton({
  icon: Icon,
  label,
  ...props
}: Omit<ComponentProps<typeof Button>, 'children' | 'className'> & {
  icon: LucideIcon;
  label: string;
}) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={label}
      className="text-ink-soft"
      {...props}
    >
      <Icon aria-hidden />
    </Button>
  );
}

const OPEN_LAYER = ['dialog', 'alertdialog', 'menu', 'listbox']
  .map((role) => `[role="${role}"][data-state="open"]`)
  .join();

const neverChanges = () => () => {};
const page = () => document.querySelector<HTMLElement>('[data-slot="page"]') ?? document.body;

/**
 * What is being read, over its list: it covers part of the page, never the menu. Esc closes it, and what
 * is open on top of it closes first.
 */
export function ReadingPanel({
  label,
  open,
  onClose,
  onPrevious,
  onNext,
  actions,
  children,
}: {
  label: string;
  /** What is being read: when it changes, the focus goes back to the top of the panel. */
  open: string;
  onClose: () => void;
  /** Null: there is nothing before or after it in the list. */
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
  /** What can be done with it, at the right of the top. */
  actions?: ReactNode;
  children: ReactNode;
}) {
  const place = useSyncExternalStore(neverChanges, page, () => null);
  const [whole, setWhole] = useState(false);
  const top = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => top.current?.focus({ preventScroll: true }), [open, place]);
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector(OPEN_LAYER)) return;
      close.current();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);
  if (!place) return null;
  return createPortal(
    <aside
      aria-label={label}
      data-slot="reading-panel"
      className={cn(
        'quiet-lines bg-card border-line shadow-dialog motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-right-4 absolute inset-y-1.5 right-1.5 z-40 flex flex-col overflow-hidden rounded-2xl border duration-150',
        whole ? 'left-1.5' : 'w-[62%] max-w-[calc(100%-12px)] min-w-[min(30rem,calc(100%-12px))]',
      )}
    >
      <div className="border-line text-ink-soft flex h-13 shrink-0 items-center gap-1 border-b px-3">
        <PanelButton ref={top} icon={ChevronsRight} label="Fechar" onClick={onClose} />
        <PanelButton
          icon={ChevronUp}
          label="Item anterior"
          disabled={!onPrevious}
          onClick={() => onPrevious?.()}
        />
        <PanelButton
          icon={ChevronDown}
          label="Próximo item"
          disabled={!onNext}
          onClick={() => onNext?.()}
        />
        <div className="ml-auto flex min-w-0 items-center gap-1.5">
          {actions}
          <PanelButton
            icon={whole ? Minimize2 : Maximize2}
            label={whole ? 'Reduzir' : 'Expandir'}
            onClick={() => setWhole(!whole)}
          />
        </div>
      </div>
      {/* With the whole page, the lines do not get longer than what is good to read. */}
      <div className={cn('flex min-h-0 w-full flex-1 flex-col', whole && 'mx-auto max-w-4xl')}>
        {children}
      </div>
    </aside>,
    place,
  );
}

/** The lines of a list that open something carry this, with their own key. */
const ROW = 'data-reading-row';

/**
 * The list behind a `ReadingPanel`: the arrows walk through its lines, and closing the panel gives
 * the focus back to the line it came from (or to the one that took its place).
 */
export function useReadingList(open: string | null, index: number) {
  const list = useRef<HTMLDivElement>(null);
  const origin = useRef<{ key: string; index: number } | null>(null);
  useEffect(() => {
    if (open) {
      if (index >= 0) origin.current = { key: open, index };
      return;
    }
    const last = origin.current;
    if (!last) return;
    origin.current = null;
    const rows = [...(list.current?.querySelectorAll<HTMLElement>(`[${ROW}]`) ?? [])];
    const target =
      rows.find((row) => row.getAttribute(ROW) === last.key) ??
      rows[Math.min(last.index, rows.length - 1)];
    (target ?? list.current)?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest' });
  }, [open, index]);
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    const target = event.target as HTMLElement;
    if (!step || event.defaultPrevented || !target.hasAttribute(ROW)) return;
    const rows = [...event.currentTarget.querySelectorAll<HTMLElement>(`[${ROW}]`)];
    event.preventDefault();
    rows[rows.indexOf(target) + step]?.focus();
  };
  return { ref: list, tabIndex: -1, onKeyDown };
}
