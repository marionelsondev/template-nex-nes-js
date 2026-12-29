'use client';

import {
  Check,
  ChevronDown,
  Component,
  Rows4,
  Ruler,
  Settings2,
  StretchHorizontal,
} from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { FieldIcon, type RecordField } from '@/components/fields';
import {
  arrowFocus,
  BackRow,
  focusRing,
  MenuIntro,
  MenuSearch,
  menuSurface,
  panelItem,
  ToolMenu,
} from '@/components/fields/menu';
import { LayoutSwitch, type ColumnTotal, type Layout } from '@/components/table';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

/** How the records are laid out. */
export interface ListLayout {
  layout: Layout;
  /** The key of the field that separates them. Null: one table with everything. */
  group: string | null;
  /** Of each column of the board, in px, unless they share the window (`fit`). */
  width: number;
  fit: boolean;
  /** Cards with only the name. */
  compact: boolean;
  /** What each column of the board calculates. */
  total: ColumnTotal | null;
}
type ListLayoutChange = (change: Partial<ListLayout>) => void;

/** What can separate records: one option, one person or group, yes or no. */
const canGroup = ({ type }: RecordField) =>
  type === 'choice' || type === 'record' || type === 'boolean';

const NONE = '';

function GroupChooser({
  label,
  fields,
  value,
  optional,
  onChange,
}: {
  label: string;
  fields: readonly RecordField[];
  value: string | null;
  /** The records can also be all together. */
  optional: boolean;
  onChange: (key: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const field = fields.find(({ key }) => key === value);
  const none = 'Sem agrupar';
  const options = [
    ...(optional ? [{ key: NONE, label: none, end: !field && <Check aria-hidden /> }] : []),
    ...fields.filter(canGroup).map((one) => ({
      key: one.key,
      label: one.label,
      icon: <FieldIcon type={one.type} />,
      checked: one === field,
      end: one === field && <Check aria-hidden />,
    })),
  ];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-menu-item
          aria-label={`${label}: ${field?.label ?? none}`}
          className={cn(
            'border-line-strong hover:bg-menu-active flex h-8 w-full items-center gap-2 rounded-md border px-2.5 text-left text-[13px] font-medium',
            focusRing,
          )}
        >
          {field && <FieldIcon type={field.type} />}
          <span className={cn('truncate', !field && 'text-ink-tertiary font-normal')}>
            {field?.label ?? none}
          </span>
          <ChevronDown aria-hidden className="text-ink-soft ml-auto size-4 shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={label}
        sideOffset={4}
        collisionPadding={8}
        className={cn(menuSurface, 'flex max-h-[400px] w-[339px] flex-col overflow-hidden p-0')}
      >
        <MenuSearch
          label="Buscar propriedade"
          height="max-h-[352px]"
          options={options}
          value={value ?? NONE}
          onChoose={(key) => {
            onChange(key || null);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

function ViewGrouping({
  fields,
  view,
  onChange,
}: {
  fields: readonly RecordField[];
  view: ListLayout;
  onChange: ListLayoutChange;
}) {
  return (
    <div className="space-y-2 overflow-y-auto p-3.5">
      <MenuIntro
        title="Agrupar por"
        description="Separe os registros em seções por uma propriedade, como a etapa."
        className="gap-4 rounded-xl p-4 [&_p]:text-[13px]"
      >
        <span className="flex w-[50px] flex-col gap-1.5">
          {[0, 1].map((section) => (
            <span key={section} className="flex flex-col gap-1">
              <span className="flex items-center gap-1">
                <span className="bg-line-strong size-1 rounded-full" />
                <span className="bg-line-strong h-[3px] w-4 rounded-full" />
              </span>
              {[0, 1, 2].map((line) => (
                <span key={line} className="bg-active h-[2px] rounded-full" />
              ))}
            </span>
          ))}
        </span>
      </MenuIntro>
      <div className="border-line rounded-xl border p-4">
        <span aria-hidden className="text-ink-tertiary mb-1 block leading-[18px] font-medium">
          Propriedade
        </span>
        <GroupChooser
          label="Propriedade"
          fields={fields}
          value={view.group}
          optional={view.layout === 'grid'}
          onChange={(group) => onChange({ group })}
        />
      </div>
    </div>
  );
}

const WIDTHS = { min: 150, max: 300 };

function ViewWidth({ view, onChange }: { view: ListLayout; onChange: ListLayoutChange }) {
  const { width, fit } = view;
  const title = 'Largura da coluna';
  const filled = ((width - WIDTHS.min) / (WIDTHS.max - WIDTHS.min)) * 100;
  return (
    <>
      <div className="p-3.5">
        <MenuIntro
          title={title}
          description="Ajuste o tamanho das colunas do quadro."
          className="gap-4 rounded-xl p-4 [&_p]:text-[13px]"
        >
          <span className="flex h-[50px] w-[50px] justify-center gap-1">
            {[0, 1, 2].map((column) => (
              <span
                key={column}
                style={{ width: `${20 + filled / 10}%` }}
                className="bg-line-strong rounded-xs"
              />
            ))}
          </span>
        </MenuIntro>
      </div>
      <div className="border-line border-t p-3.5 pt-2.5 pb-4">
        <span aria-hidden className="text-ink-tertiary block leading-[18px] font-medium">
          {title}
        </span>
        <input
          type="range"
          aria-label={title}
          aria-valuetext={`${width} pixels`}
          {...WIDTHS}
          step={5}
          value={width}
          disabled={fit}
          style={{ '--filled': `${filled}%` } as CSSProperties}
          className={cn(
            'mt-[26px] block h-4 w-full cursor-pointer appearance-none bg-transparent outline-none disabled:cursor-default',
            '[&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-cell [&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--color-ink)_var(--filled),var(--color-line-strong)_var(--filled))] disabled:[&::-webkit-slider-runnable-track]:bg-none disabled:[&::-webkit-slider-runnable-track]:bg-line-strong',
            '[&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-cell [&::-moz-range-track]:bg-line-strong [&::-moz-range-progress]:h-1.5 [&::-moz-range-progress]:rounded-cell [&::-moz-range-progress]:bg-ink disabled:[&::-moz-range-progress]:bg-line-strong',
            '[&::-webkit-slider-thumb]:-mt-[5px] [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-elevated [&::-webkit-slider-thumb]:shadow-panel [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-elevated [&::-moz-range-thumb]:shadow-panel',
            'focus-visible:[&::-webkit-slider-thumb]:ring-2 focus-visible:[&::-webkit-slider-thumb]:ring-ring focus-visible:[&::-moz-range-thumb]:ring-2 focus-visible:[&::-moz-range-thumb]:ring-ring',
          )}
          onChange={(event) => onChange({ width: Number(event.target.value) })}
        />
        <label className="mt-[22px] grid cursor-pointer grid-cols-[16px_1fr] items-center gap-2 font-medium">
          <input
            type="checkbox"
            checked={fit}
            onChange={() => onChange({ fit: !fit })}
            className="peer border-line-normal checked:border-ink checked:bg-ink focus-visible:ring-ring col-start-1 row-start-1 size-4 cursor-pointer appearance-none rounded-sm border outline-none focus-visible:ring-2"
          />
          <Check
            aria-hidden
            strokeWidth={2.5}
            className="text-surface pointer-events-none invisible col-start-1 row-start-1 size-3 justify-self-center peer-checked:visible"
          />
          Ajustar à janela
        </label>
      </div>
    </>
  );
}

function Row({
  icon,
  label,
  value,
  onOpen,
}: {
  icon: ReactNode;
  label: string;
  value?: ReactNode;
  onOpen: () => void;
}) {
  return (
    <button type="button" data-menu-item className={panelItem} onClick={onOpen}>
      {icon}
      {label}
      {value && (
        <span className="text-ink-tertiary ml-auto flex min-w-0 items-center gap-1.5 truncate font-normal">
          {value}
        </span>
      )}
    </button>
  );
}

interface ViewMenuProps {
  fields: readonly RecordField[];
  view: ListLayout;
  onChange: ListLayoutChange;
}

function ViewOptions({ fields, view, onChange }: ViewMenuProps) {
  const [page, setPage] = useState<'group' | 'width' | null>(null);
  const board = view.layout === 'board';
  const group = fields.find(({ key }) => key === view.group);
  // The line that opened the page is gone, and the keyboard goes on from the top of it.
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (page) panel.current?.querySelector<HTMLElement>('[data-menu-back]')?.focus();
  }, [page]);
  return (
    <div ref={panel} className="flex min-h-0 flex-col" onKeyDown={arrowFocus}>
      {page ? (
        <>
          <div className="border-line shrink-0 border-b px-3.5 pt-2 pb-2.5">
            <BackRow
              short
              label={page === 'group' ? 'Agrupar por' : 'Largura da coluna'}
              onBack={() => setPage(null)}
            />
          </div>
          {page === 'group' ? (
            <ViewGrouping fields={fields} view={view} onChange={onChange} />
          ) : (
            <ViewWidth view={view} onChange={onChange} />
          )}
        </>
      ) : (
        <>
          <div className="border-line border-b p-2 pb-2.5">
            <LayoutSwitch
              value={view.layout}
              // A board needs something to separate its columns.
              onChange={(layout) =>
                onChange({
                  layout,
                  ...(layout === 'board' &&
                    !group && { group: fields.find(canGroup)?.key ?? null }),
                })
              }
            />
          </div>
          <div className="p-2 pt-2.5">
            <Row
              icon={<Component aria-hidden />}
              label="Agrupar por"
              value={
                group && (
                  <>
                    <FieldIcon type={group.type} />
                    <span className="truncate">{group.label}</span>
                  </>
                )
              }
              onOpen={() => setPage('group')}
            />
            {board && (
              <Row
                icon={<Ruler aria-hidden />}
                label="Largura da coluna"
                onOpen={() => setPage('width')}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function ViewMenu(props: ViewMenuProps) {
  return (
    <ToolMenu label="Opções da visão" icon={Settings2} className="w-[400px]">
      <ViewOptions {...props} />
    </ToolMenu>
  );
}

/** At the end of the band of filters of a board: whole cards, or only their names. */
export function DensitySwitch({
  compact,
  onChange,
}: {
  compact: boolean;
  onChange: (compact: boolean) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Tamanho dos cartões"
      className="bg-surface-sunken mt-1 flex h-9 w-[66px] pointer-coarse:w-[90px] items-center justify-between rounded-lg p-1"
    >
      {[false, true].map((value) => {
        const Icon = value ? Rows4 : StretchHorizontal;
        const label = value ? 'Só o nome' : 'Todas as propriedades';
        return (
          <button
            key={label}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={compact === value}
            onClick={() => onChange(value)}
            className={cn(
              'text-ink-tertiary hover:text-ink grid size-7 place-items-center rounded-md pointer-coarse:w-10 [&_svg]:size-4',
              focusRing,
              compact === value && 'bg-control-raised text-ink shadow-xs',
            )}
          >
            <Icon aria-hidden />
          </button>
        );
      })}
    </div>
  );
}
