import { Percent, X } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { FieldIcon, summariesOf, type FieldSummary, type RecordField } from '../fields';
import { dropdownItem as item, menuSurface } from '../fields/menu';
import type { ColumnTotal } from '../table';
import { summaryNames } from '../table/labels';
import { totalOf } from './total-choice';

const surface = cn(menuSurface, 'p-2');
const list = cn(surface, 'max-h-[min(400px,var(--radix-dropdown-menu-content-available-height))]');

export interface ColumnTotalProps {
  /** What is calculated now, the same for every column. Null: nothing. */
  total: ColumnTotal | null;
  /** The fields that can be calculated. */
  totalFields: readonly RecordField[];
  onTotal: (total: ColumnTotal | null) => void;
}

/** What a column of the board calculates. A click changes the property and the calculation of all. */
export function ColumnTotalMenu({
  group,
  text,
  dimmed,
  total,
  totalFields,
  onTotal,
}: ColumnTotalProps & { group: string; text: string | undefined; dimmed: boolean }) {
  const field = totalFields.find(({ key }) => key === total?.field);
  const says = field && total && `${field.label}, ${summaryNames[total.summary].name}`;
  function choose(key: string) {
    const next = totalFields.find((option) => option.key === key);
    if (next) onTotal(totalOf(next, total));
  }
  return (
    <DropdownMenu>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger
              data-testid="board-sum"
              aria-label={`${group}: ${says ? `${says}, ${text ?? '...'}` : 'Calcular a coluna'}`}
              className={cn(
                'text-ink hover:bg-surface-subtle data-open:bg-surface-subtle focus-visible:ring-ring flex h-6 shrink-0 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap outline-none transition-opacity focus-visible:ring-2',
                dimmed && 'opacity-40',
              )}
            >
              {text ? text : <Percent aria-hidden className="text-ink-tertiary size-4" />}
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent sideOffset={4} className="rounded-sm px-2 py-1 leading-[16.8px]">
            <p>{says || 'Calcular a coluna'}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <DropdownMenuContent align="end" sideOffset={6} className={cn(surface, 'w-60')}>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className={item}>
            Propriedade
            <span className="text-ink-tertiary ml-auto truncate pl-2 font-normal [&+svg]:ml-0">
              {field?.label}
            </span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className={cn(list, 'w-60 overflow-y-auto')}>
            <DropdownMenuRadioGroup value={total?.field ?? ''} onValueChange={choose}>
              {totalFields.map((option) => (
                <DropdownMenuRadioItem
                  key={option.key}
                  value={option.key}
                  className={cn(item, 'pr-8')}
                >
                  <FieldIcon type={option.type} className="text-ink-soft size-4" />
                  <span className="truncate">{option.label}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        {field && total ? (
          <>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className={item}>
                Cálculo
                <span className="text-ink-tertiary ml-auto truncate pl-2 font-normal [&+svg]:ml-0">
                  {summaryNames[total.summary].name}
                </span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className={cn(surface, 'min-w-44')}>
                <DropdownMenuRadioGroup
                  value={total.summary}
                  onValueChange={(summary) =>
                    onTotal({ field: field.key, summary: summary as FieldSummary })
                  }
                >
                  {summariesOf(field).map((summary) => (
                    <DropdownMenuRadioItem
                      key={summary}
                      value={summary}
                      className={cn(item, 'pr-8')}
                    >
                      {summaryNames[summary].name}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuItem className={item} onSelect={() => onTotal(null)}>
              <X />
              Tirar o cálculo
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
