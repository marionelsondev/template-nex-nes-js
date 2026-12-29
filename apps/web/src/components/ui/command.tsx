'use client';

import * as React from 'react';
import { coarsePointer } from '@/lib/coarse-pointer';
import { cn } from '@/lib/utils';
import { Command as CommandPrimitive } from 'cmdk';
import { SearchIcon } from 'lucide-react';

/**
 * Search list for shadcn/ui (cmdk), used within a `Popover' for the searchable selector
 * (`OptionSelect searchable`). The search field is at the top, with the magnifying glass in front;
 * the appearance of the items comes from `selectItemClassName`, the same as the common selector.
 */
function Command({ className, ...props }: React.ComponentProps<typeof CommandPrimitive>) {
  return (
    <CommandPrimitive
      data-slot="command"
      className={cn(
        'bg-popover text-popover-foreground flex h-full w-full flex-col overflow-hidden',
        className,
      )}
      {...props}
    />
  );
}

function CommandInput({
  className,
  autoFocus = false,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <div data-slot="command-input-wrapper" className="relative shrink-0">
      <SearchIcon
        aria-hidden="true"
        className="text-ink-tertiary pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2"
      />
      <CommandPrimitive.Input
        data-slot="command-input"
        // Under a finger the keyboard would cover the list, which is what the person came for.
        autoFocus={autoFocus && !coarsePointer()}
        className={cn(
          'text-ink placeholder:text-ink-tertiary h-12 w-full min-w-0 border-0 bg-transparent pr-3 pl-10 text-[13px] font-normal outline-none',
          className,
        )}
        {...props}
      />
    </div>
  );
}

function CommandList({
  className,
  label = 'Opções',
  ...props
}: React.ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      label={label}
      data-slot="command-list"
      className={cn('max-h-72 scroll-py-1 overflow-x-hidden overflow-y-auto p-1', className)}
      {...props}
    />
  );
}

function CommandEmpty({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return (
    <CommandPrimitive.Empty
      data-slot="command-empty"
      className={cn('text-muted-foreground px-2 py-3 text-sm', className)}
      {...props}
    />
  );
}

function CommandGroup({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
  return <CommandPrimitive.Group data-slot="command-group" className={className} {...props} />;
}

function CommandItem({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Item>) {
  return <CommandPrimitive.Item data-slot="command-item" className={className} {...props} />;
}

export { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList };
