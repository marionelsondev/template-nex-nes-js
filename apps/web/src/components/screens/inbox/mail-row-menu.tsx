'use client';

import { Archive, ArchiveRestore, Ellipsis, Mail, MailOpen, type LucideIcon } from 'lucide-react';
import { ContextMenu } from 'radix-ui';
import type { ReactNode } from 'react';
import { dropdownItem, menuSurface } from '@/components/fields/menu';
import { cn } from '@/lib/utils';
import type { MockThread } from '@/mock/messages';

export const readLabel = (unread: boolean) =>
  unread ? 'Marcar como lida' : 'Marcar como não lida';

export interface RowActions {
  onArchive: (ids: string[], archived: boolean) => void;
  onRead: (ids: string[], read: boolean) => void;
}

function Item({
  icon: Icon,
  label,
  onSelect,
}: {
  icon: LucideIcon;
  label: string;
  onSelect: () => void;
}) {
  return (
    <ContextMenu.Item
      className={cn(
        dropdownItem,
        'flex cursor-pointer items-center outline-none select-none [&_svg]:size-4',
      )}
      onSelect={onSelect}
    >
      <Icon aria-hidden />
      {label}
    </ContextMenu.Item>
  );
}

/** What the line accepts, by the right button of the mouse over it or by its `RowMenuButton`. */
export function RowMenu({
  thread: { id, unread, archived },
  onArchive,
  onRead,
  children,
}: RowActions & { thread: MockThread; children: ReactNode }) {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content
          collisionPadding={8}
          className={cn(menuSurface, 'z-50 min-w-44 p-1.5')}
        >
          <Item
            icon={unread ? MailOpen : Mail}
            label={readLabel(unread)}
            onSelect={() => onRead([id], unread)}
          />
          <Item
            icon={archived ? ArchiveRestore : Archive}
            label={archived ? 'Mover para a caixa de entrada' : 'Arquivar'}
            onSelect={() => onArchive([id], !archived)}
          />
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

/** Opens the same menu as the right button, for who does not know it is there. */
export function RowMenuButton({ label, className }: { label: string; className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-haspopup="menu"
      onClick={(event) => {
        const { left, bottom } = event.currentTarget.getBoundingClientRect();
        event.currentTarget.dispatchEvent(
          new MouseEvent('contextmenu', { bubbles: true, clientX: left, clientY: bottom + 4 }),
        );
      }}
      className={cn(
        'text-ink-soft hover:bg-selection focus-visible:ring-ring grid size-6 place-items-center rounded-full outline-none focus-visible:ring-2',
        className,
      )}
    >
      <Ellipsis aria-hidden className="size-4" />
    </button>
  );
}
