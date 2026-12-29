import { ChevronDown, Copy, Filter, X } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { DropdownMenu, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { PopoverContent } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { ChoiceChip, FieldIcon, summariesOf, type FieldSummary } from '../fields';
import { arrowFocus, focusRing, menuSurface, panelItem } from '../fields/menu';
import type { ListColumn } from './columns';
import { summaryNames, typeName } from './labels';
import { SummaryMenu } from './summary-menu';

const box = 'border-line-normal flex h-8 w-full items-center gap-2 rounded-md border px-2.5';
const caption = 'text-ink-tertiary block pb-[5px] text-xs leading-[16.8px]';

interface ColumnMenuProps {
  column: ListColumn;
  /** The name of the record: it always has its place, and no calculation. */
  name: boolean;
  summary: FieldSummary | undefined;
  onRename: (label: string) => void;
  onSummary: (summary: FieldSummary | null) => void;
  onFilter: (() => void) | undefined;
  /** Undefined for the name. */
  onDuplicate: (() => void) | undefined;
  onHide: (() => void) | undefined;
  /** What was chosen closes the menu. */
  close: () => void;
  /** It is closed and nothing else took the focus. */
  onClosed: () => void;
}

/** What the column is in this view, what its foot calculates, and what can be done with it. */
export function ColumnMenu(props: ColumnMenuProps) {
  const { column, name, summary, onSummary, onClosed } = props;
  const { field } = column;
  const id = useId();
  // As it is typed: what is kept comes back without the spaces at the ends.
  const [label, setLabel] = useState(column.label === field.label ? '' : column.label);
  /** Runs when the menu has already left: it would take the focus back from what opens. */
  const after = useRef<(() => void) | null>(null);
  const leave = (run: () => void) => {
    after.current = run;
    props.close();
  };
  const choices = field.type === 'choice' || field.type === 'choices' ? field.choices : undefined;

  return (
    <PopoverContent
      align="center"
      sideOffset={10}
      collisionPadding={8}
      aria-label={`Coluna ${column.label}`}
      onKeyDown={(event) => {
        // The table behind has its own keys.
        event.stopPropagation();
        arrowFocus(event);
      }}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        if (after.current) after.current();
        else onClosed();
      }}
      className={cn(menuSurface, 'w-[340px] p-2')}
    >
      <div className="space-y-2.5 px-0.5 pt-0.5 pb-2.5">
        <div>
          <label htmlFor={id} className={caption}>
            Nome da coluna
          </label>
          <input
            id={id}
            value={label}
            autoComplete="off"
            placeholder={field.label}
            onChange={(event) => {
              setLabel(event.target.value);
              props.onRename(event.target.value);
            }}
            className="border-line-strong placeholder:text-ink-tertiary h-[39px] w-full rounded-md border bg-transparent px-2.5 outline-none"
          />
        </div>
        <div>
          <span className={caption}>Tipo da coluna</span>
          <span className={cn(box, 'opacity-50')}>
            <FieldIcon type={field.type} className="text-ink-soft size-4" />
            <span className="truncate font-medium">{typeName(field.type)}</span>
            <ChevronDown aria-hidden className="text-ink-soft ml-auto size-4" />
          </span>
        </div>
        {choices?.length ? (
          <div>
            <span className={caption}>Opções</span>
            <ul className="flex max-h-32 flex-wrap gap-[5px] overflow-y-auto">
              {choices.map((choice) => (
                <li key={choice.id} className="flex max-w-full">
                  <ChoiceChip choice={choice} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {!name && summariesOf(field).length ? (
          <div>
            <span className={caption}>Resumo</span>
            <DropdownMenu>
              <DropdownMenuTrigger
                data-menu-item
                aria-label={`Resumo: ${summary ? summaryNames[summary].name : 'nenhum'}`}
                className={cn(box, 'justify-between', focusRing, !summary && 'text-ink-tertiary')}
              >
                {summary ? summaryNames[summary].name : 'Escolher'}
                <ChevronDown aria-hidden className="text-ink-soft size-4" />
              </DropdownMenuTrigger>
              <SummaryMenu
                field={field}
                value={summary}
                onChange={onSummary}
                className="w-[318px] p-[5px]"
              />
            </DropdownMenu>
          </div>
        ) : null}
      </div>
      {props.onFilter ? (
        <button
          type="button"
          data-menu-item
          className={panelItem}
          onClick={() => leave(props.onFilter!)}
        >
          <Filter aria-hidden />
          Filtrar por esta coluna
        </button>
      ) : null}
      {props.onDuplicate ? (
        <button
          type="button"
          data-menu-item
          className={panelItem}
          onClick={() => leave(props.onDuplicate!)}
        >
          <Copy aria-hidden />
          Duplicar a coluna
        </button>
      ) : null}
      {props.onHide ? (
        <button
          type="button"
          data-menu-item
          className={panelItem}
          onClick={() => leave(props.onHide!)}
        >
          <X aria-hidden />
          Tirar da visão
        </button>
      ) : null}
    </PopoverContent>
  );
}
