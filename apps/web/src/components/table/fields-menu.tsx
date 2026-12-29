'use client';

import { Grid2x2, GripVertical, Info, Plus, Settings2, X } from 'lucide-react';
import Link from 'next/link';
import { useState, type ReactElement } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { FieldIcon, type RecordField } from '../fields';
import {
  arrowFocus,
  backOnEscape,
  BackRow,
  focusRing,
  groupTitle,
  menuSurface,
  MenuSearch,
  type MenuOption,
  panelItem,
  pillButton,
} from '../fields/menu';
import { newColumn, type ListColumn } from './columns';
import { useReorder } from './use-reorder';

interface FieldsMenuProps {
  /** Everything that can be a column. */
  fields: readonly RecordField[];
  /** The ones on, in order; the first one is the name, which does not leave. */
  columns: readonly ListColumn[];
  onChange: (visible: string[]) => void;
  /** Creates another property. Without it, there is no such button. */
  onCreate?: () => void;
  /** Where the properties are managed. */
  settingsHref?: string;
}

type Page = 'visible' | 'catalog';
const panel =
  'flex max-h-[min(600px,var(--radix-popover-content-available-height))] w-[340px] flex-col overflow-hidden p-0';

/**
 * Puts on a field. It stays where it is, for the next one; a field that is already there comes
 * again, as another column.
 */
function Catalog({
  fields,
  columns,
  onChange,
  onCreate,
  onBack,
}: FieldsMenuProps & { onBack?: () => void }) {
  const visible = columns.map(({ key }) => key);
  const title = 'Adicionar propriedade';
  const options = fields.map(({ key, label, type, description }): MenuOption => ({
    key,
    label,
    icon: <FieldIcon type={type} className="text-ink-soft size-4" />,
    end: description && (
      <span title={description}>
        <Info aria-label={description} className="text-ink-tertiary!" />
      </span>
    ),
  }));
  return (
    <>
      <div className="border-line shrink-0 border-b px-2 py-1">
        {onBack ? (
          <BackRow label={title} onBack={onBack} />
        ) : (
          <h3 className="flex h-8 items-center gap-2 px-[7px] text-base font-semibold">
            <Plus aria-hidden className="text-ink-soft size-4" />
            {title}
          </h3>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col **:data-[selected=true]:bg-menu-active!">
        <MenuSearch
          label="Buscar propriedades"
          height="max-h-none flex-1 min-h-0"
          options={options}
          onChoose={(key) => onChange([...visible, newColumn(visible, key)])}
        />
      </div>
      {onCreate && (
        <footer className="border-line shrink-0 border-t p-2">
          <button type="button" data-menu-item className={panelItem} onClick={onCreate}>
            <Plus aria-hidden />
            Criar uma propriedade
          </button>
        </footer>
      )}
    </>
  );
}

function VisibleFields({
  columns,
  onChange,
  settingsHref,
  onAdd,
}: FieldsMenuProps & { onAdd: () => void }) {
  const keys = columns.map(({ key }) => key);
  const move = (key: string, to: number) =>
    onChange(keys.filter((item) => item !== key).toSpliced(Math.max(1, to), 0, key));
  const { order, itemProps } = useReorder(keys, move);
  return (
    <>
      <h3 className={cn(groupTitle, 'flex items-center justify-between px-[15px] pt-[15px] pb-2')}>
        Propriedades visíveis
        {settingsHref && (
          <Link
            href={settingsHref}
            aria-label="Gerenciar propriedades"
            title="Gerenciar propriedades"
            className={cn('hover:text-ink rounded-sm', focusRing)}
          >
            <Settings2 aria-hidden className="size-4" />
          </Link>
        )}
      </h3>
      <ul className="min-h-0 overflow-y-auto px-2 pb-2">
        {order.map((key, index) => {
          const { field } = columns.find((item) => item.key === key)!;
          const fixed = key === keys[0];
          return (
            <li
              key={key}
              {...(!fixed && itemProps(key))}
              className="hover:bg-menu-active flex h-7.5 items-center gap-1.5 rounded-row pr-1 pl-0.5 font-medium data-dragging:opacity-40"
            >
              {fixed ? (
                <span className="w-5 shrink-0" />
              ) : (
                <button
                  type="button"
                  data-menu-item
                  aria-label={`Mover ${field.label}`}
                  title="Arraste, ou use Alt com as setas"
                  onKeyDown={(event) => {
                    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
                    if (!step || !event.altKey) return;
                    event.preventDefault();
                    move(key, index + step);
                  }}
                  className={cn(
                    'text-ink grid h-6 w-5 shrink-0 cursor-grab! place-items-center rounded-sm opacity-25 hover:opacity-60 focus-visible:opacity-100',
                    focusRing,
                  )}
                >
                  <GripVertical aria-hidden className="size-4" />
                </button>
              )}
              <span className="min-w-0 flex-1 truncate" title={field.description}>
                {field.label}
              </span>
              {!fixed && (
                <button
                  type="button"
                  aria-label={`Tirar ${field.label} da visão`}
                  onClick={() => onChange(keys.filter((item) => item !== key))}
                  className={cn(
                    'text-ink-tertiary hover:text-ink grid size-6 shrink-0 place-items-center rounded-sm',
                    focusRing,
                  )}
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <footer className="border-line shrink-0 border-t p-2">
        <button type="button" data-menu-item className={panelItem} onClick={onAdd}>
          <Plus aria-hidden />
          Adicionar propriedade
        </button>
      </footer>
    </>
  );
}

/** The fields of the view: their order, which ones are on, and new ones. */
export function FieldsMenu(props: FieldsMenuProps) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<Page>('visible');
  const count = props.columns.length;
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setPage('visible');
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${'Propriedades'} ${count || ''}`.trim()}
          className={cn(
            pillButton,
            'group/open text-ink hover:bg-surface-subtle data-[state=open]:bg-surface-subtle pr-3 pl-2.5',
          )}
        >
          <Grid2x2
            aria-hidden
            className="text-ink-tertiary m-px size-3.5! group-data-[state=open]/open:text-ink rotate-45"
          />
          <span className="@max-[640px]:hidden">Propriedades</span>
          <span className="text-ink-soft pl-1 text-xs">{count || ''}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="center"
        sideOffset={10}
        collisionPadding={8}
        aria-label="Propriedades"
        className={cn(menuSurface, panel)}
        onKeyDown={arrowFocus}
        onEscapeKeyDown={backOnEscape}
      >
        {page === 'visible' ? (
          <VisibleFields {...props} onAdd={() => setPage('catalog')} />
        ) : (
          <Catalog {...props} onBack={() => setPage('visible')} />
        )}
      </PopoverContent>
    </Popover>
  );
}

/** The same catalog from another place: the "+" at the end of the header of the table. */
export function AddFieldMenu({ children, ...props }: FieldsMenuProps & { children: ReactElement }) {
  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={8}
        aria-label="Adicionar propriedade"
        className={cn(menuSurface, panel)}
      >
        <Catalog {...props} />
      </PopoverContent>
    </Popover>
  );
}
