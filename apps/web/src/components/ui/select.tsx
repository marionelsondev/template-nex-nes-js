'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Select as SelectPrimitive } from 'radix-ui';
import { CheckIcon, ChevronDownIcon, ChevronUpIcon } from 'lucide-react';

/**
 * Shadcn/ui (Radix Select) selector with the appearance of Template: 32 px trigger equal to text
 * field, floating list, gray highlighted item and bold item chosen with the mark on the right.
 * Screens do not use these parts directly: they use `OptionSelect`
 * (`components/base/option-select.tsx`), which mounts everything from a list of options.
 */
function Select({ ...props }: React.ComponentProps<typeof SelectPrimitive.Root>) {
  return <SelectPrimitive.Root data-slot="select" {...props} />;
}

function SelectValue({ ...props }: React.ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />;
}

/** Classes of the trigger, divided with the trigger of the selector with searchable. */
const selectTriggerClassName =
  "group/select-trigger flex h-8 w-fit min-w-0 items-center justify-between gap-2 rounded-md border border-line-normal bg-transparent py-1 pr-2 pl-2 text-left text-sm whitespace-nowrap transition-[color,box-shadow] outline-none focus-visible:border-ink-tertiary disabled:cursor-not-allowed disabled:bg-background disabled:text-muted-foreground aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-placeholder:text-muted-foreground data-[size=sm]:h-7.5 data-[state=open]:border-ring [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4";

/** The trigger arrow: turn up with the list open. */
function SelectChevron() {
  return (
    <ChevronDownIcon
      aria-hidden="true"
      className="text-muted-foreground size-4 transition-transform group-data-[state=open]/select-trigger:rotate-180"
    />
  );
}

function SelectTrigger({
  className,
  size = 'default',
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger> & {
  size?: 'sm' | 'default';
}) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={size}
      className={cn(selectTriggerClassName, className)}
      {...props}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      <SelectPrimitive.Icon asChild>
        <SelectChevron />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

/** List panel classes, divided with the search selector. */
const selectContentClassName =
  'z-50 overflow-hidden rounded-xl border border-line bg-elevated text-[13px] text-ink shadow-panel duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95';

/**
 * Classes of a list item, divided with the search selector: `data-highlighted` (Radix) and
 * `data-selected` (cmdk) mark the item under the cursor or keyboard.
 */
const selectItemClassName =
  'group/select-item relative flex min-h-7.5 w-full cursor-pointer items-center gap-2 rounded-lg py-1 pr-8 pl-2 text-[13px] outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-menu-active data-[selected=true]:bg-menu-active data-[selected=true]:text-ink font-normal';

/** The mark of the item chosen: blue at rest, clear under the cursor. */
function SelectItemCheck() {
  return (
    <CheckIcon
      aria-hidden="true"
      className="text-ink pointer-events-none size-4 group-data-highlighted/select-item:text-ink group-data-[selected=true]/select-item:text-ink"
    />
  );
}

function SelectContent({
  className,
  children,
  position = 'popper',
  align = 'start',
  sideOffset = 4,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Content>) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        className={cn(
          selectContentClassName,
          'relative max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) origin-(--radix-select-content-transform-origin)',
          className,
        )}
        position={position}
        align={align}
        sideOffset={sideOffset}
        {...props}
      >
        <SelectScrollUpButton />
        <SelectPrimitive.Viewport className="max-h-72 p-1.5">{children}</SelectPrimitive.Viewport>
        <SelectScrollDownButton />
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

function SelectItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(selectItemClassName, className)}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
        <SelectPrimitive.ItemIndicator>
          <SelectItemCheck />
        </SelectPrimitive.ItemIndicator>
      </span>
    </SelectPrimitive.Item>
  );
}

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpButton>) {
  return (
    <SelectPrimitive.ScrollUpButton
      data-slot="select-scroll-up-button"
      className={cn(
        "bg-elevated z-10 flex cursor-default items-center justify-center py-1 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      <ChevronUpIcon aria-hidden="true" />
    </SelectPrimitive.ScrollUpButton>
  );
}

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownButton>) {
  return (
    <SelectPrimitive.ScrollDownButton
      data-slot="select-scroll-down-button"
      className={cn(
        "bg-elevated z-10 flex cursor-default items-center justify-center py-1 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      <ChevronDownIcon aria-hidden="true" />
    </SelectPrimitive.ScrollDownButton>
  );
}

export {
  Select,
  SelectChevron,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  selectContentClassName,
  selectTriggerClassName,
};
