import { X } from 'lucide-react';
import { CommandInput } from '@/components/ui/command';
import type { ComponentProps, MouseEvent } from 'react';
import { cn } from '@/lib/utils';
import type { EditorProps } from './types';

export const optionStyle =
  'text-small text-ink data-[selected=true]:bg-active flex min-h-[30px] cursor-pointer items-center gap-2 rounded-md px-[5px] font-medium select-none';

/** With the mouse too, the search keeps the focus for the next one. */
export const keepSearch = (event: MouseEvent) => event.preventDefault();

/** The search on top of a list, as tall as the cell. The magnifying glass is left out. */
export function SearchLine({
  problem,
  className,
  ...props
}: ComponentProps<typeof CommandInput> & Pick<EditorProps, 'problem'>) {
  return (
    <div className="[&_svg]:hidden">
      <CommandInput
        {...props}
        {...problem}
        autoFocus
        className={cn('h-9 px-2.5 text-small', className)}
      />
    </div>
  );
}

/** Takes out what is chosen. The search keeps the focus. */
export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      title={label}
      onMouseDown={keepSearch}
      onClick={onClick}
      className="text-ink-tertiary hover:text-ink grid size-5 shrink-0 place-items-center rounded-sm"
    >
      <X aria-hidden className="size-3.5" />
    </button>
  );
}
