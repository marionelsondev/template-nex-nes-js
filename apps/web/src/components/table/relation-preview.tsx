'use client';

import { HoverCard } from 'radix-ui';
import { useRef, useState, type ReactNode } from 'react';
import { valueOf, type RecordField, type RecordRow } from '../fields';

/** What a linked record is, shown below its cell while the cursor rests on it. */
export function RelationPreview({
  field,
  row,
  children,
}: {
  field: RecordField;
  row: RecordRow;
  children: ReactNode;
}) {
  const cell = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  if (field.type !== 'record' || !field.preview) return children;
  const value = row.values[field.key];
  // Without one, the cell is drawn the same: another one in its place would lose the focus.
  const shown = value ? valueOf('record', value) : null;

  // Not for who arrives with the keyboard, nor over the editor of the cell.
  const mayOpen = () =>
    !!shown &&
    !!cell.current?.matches(':hover') &&
    !cell.current.querySelector('[aria-expanded=true]');
  return (
    <HoverCard.Root
      open={open}
      onOpenChange={(next) => setOpen(next && mayOpen())}
      openDelay={350}
      closeDelay={100}
    >
      <HoverCard.Trigger asChild>
        <div ref={cell} className="flex size-full" onPointerDownCapture={() => setOpen(false)}>
          {children}
        </div>
      </HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          align="start"
          sideOffset={4}
          collisionPadding={10}
          className="bg-elevated text-ink shadow-panel data-open:animate-in data-open:fade-in-0 z-50 w-[300px] rounded-xl p-2 text-[13px] duration-150 [&>div:only-child]:mb-0"
        >
          {shown && field.preview(shown)}
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}
