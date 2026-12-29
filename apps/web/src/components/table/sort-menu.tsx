'use client';

import { ArrowDown, ArrowUpDown, ArrowUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RecordField } from '../fields';
import { MenuIntro, MenuSearch, ToolMenu } from '../fields/menu';
import { MANUAL, type TableView } from './columns';

interface SortMenuProps {
  sort: TableView['sort'];
  fields: readonly RecordField[];
  onChange: (sort: TableView['sort']) => void;
  /** The rows can also be put in order by hand. */
  manual?: boolean;
}

/** What puts the rows in order. */
export function SortMenu(props: SortMenuProps) {
  return (
    <ToolMenu label="Ordenar por" icon={ArrowUpDown} className="h-[600px] w-[340px]">
      <SortOptions {...props} />
    </ToolMenu>
  );
}

function SortOptions({ sort, fields, onChange, manual = false }: SortMenuProps) {
  const Arrow = sort.desc ? ArrowDown : ArrowUp;
  const options = [
    ...(manual ? [{ key: MANUAL, label: 'Ordem manual, arrastando' }] : []),
    ...fields.filter((field) => field.sortable !== false),
  ].map(({ key, label }) => ({
    key,
    label,
    checked: key === sort.field,
    end: key === sort.field && key !== MANUAL && (
      <Arrow aria-label={sort.desc ? 'decrescente' : 'crescente'} />
    ),
  }));
  return (
    <>
      <div className="border-line border-b p-1 pb-[5px]">
        <MenuIntro
          title="Ordenar por"
          description="O que organiza a lista. Escolha de novo para inverter a ordem."
        >
          <ArrowDown className="bg-active text-ink-tertiary size-5 rounded-full p-1" />
          <span className="flex flex-col gap-[4px]">
            {Array.from({ length: 6 }, (_, index) => (
              <span
                key={index}
                className={cn(
                  'h-[3px] w-5 rounded-full',
                  index < 3 ? 'bg-list-table' : 'bg-line-strong',
                )}
              />
            ))}
          </span>
        </MenuIntro>
      </div>
      <MenuSearch
        boxed
        label="Buscar colunas"
        title="Colunas"
        options={options}
        value={sort.field}
        height="max-h-none flex-1 min-h-0 px-2"
        onChoose={(field) =>
          onChange({ field, desc: field === sort.field && field !== MANUAL && !sort.desc })
        }
      />
    </>
  );
}
