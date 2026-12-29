'use client';

import { Check, ChevronDown, TextSearch, X } from 'lucide-react';
import { useImperativeHandle, type ReactNode, type Ref } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { dropdownItem, menuSurface, pillButton } from '../fields/menu';
import { AddRule, RulePills, useRules } from './rule-list';
import type { Condition, FilterRule } from './rules';

export interface FilterBarHandle {
  /** Starts a condition by this field: "filter by this column". */
  add: (field: string) => void;
}
interface SaveFilters {
  label: string;
  /** Left out, everything is saved. */
  onSave?: () => void;
  other?: { label: string; onSave: () => void };
}
interface FilterBarProps {
  ref?: Ref<FilterBarHandle>;
  /** "Filtrar projetos". */
  title: string;
  /** From `conditionsOf`. */
  conditions: readonly Condition[];
  rules: readonly FilterRule[];
  /** Only with the rules that are finished. */
  onChange: (rules: FilterRule[]) => void;
  /** Keeps the filters. Left out, there is no button. */
  save?: SaveFilters | undefined;
  /** The right end: the density of a board. */
  children?: ReactNode;
}

const solid = cn(pillButton, 'bg-ink text-surface');

/** In two pieces while there is something to save; then the second one closes. */
function SaveButton({ label, onSave, other }: SaveFilters) {
  return (
    <div className={cn('flex shrink-0', !onSave && 'opacity-20')}>
      <button
        type="button"
        disabled={!onSave}
        className={cn(solid, onSave && 'hover:bg-ink/90', other && 'rounded-r-none')}
        onClick={onSave}
      >
        {onSave ? <TextSearch aria-hidden /> : <Check aria-hidden />}
        {label}
      </button>
      <div
        className={cn(
          'overflow-hidden transition-[width] duration-200 ease-[cubic-bezier(.4,0,.2,1)]',
          other ? 'w-[31px] pl-px pointer-coarse:w-[41px]' : 'w-0',
        )}
      >
        {other && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={'Outras formas de salvar'}
                className={cn(
                  solid,
                  'hover:bg-ink/90 w-7.5 rounded-l-none px-[5px] pointer-coarse:w-10 pointer-coarse:justify-center',
                )}
              >
                <ChevronDown aria-hidden />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={8}
              className={cn(menuSurface, 'w-auto min-w-[158px] p-2')}
            >
              <DropdownMenuItem className={dropdownItem} onSelect={other.onSave}>
                {other.label}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}

/** The band above what is filtered, in one piece with it. */
export function FilterBar({
  ref,
  title,
  conditions,
  rules: saved,
  onChange,
  save,
  children,
}: FilterBarProps) {
  const rules = useRules(saved, onChange);
  useImperativeHandle(ref, () => ({
    add(field) {
      const condition = conditions.find((one) => one.field === field);
      if (condition) rules.add(condition);
    },
  }));
  const some = rules.shown.length > 0;
  const applied = rules.shown.length > (rules.draft ? 1 : 0);
  return (
    <div
      role="group"
      aria-label="Filtros"
      className={cn(
        // The shadow closes the hair that some screens leave between the band and what is below it.
        'bg-surface-subtle flex min-h-12 shrink-0 flex-wrap items-center gap-1.5 rounded-t-xl py-1 pr-2.5 shadow-[0_1px_0_var(--color-surface-subtle)]',
        some ? 'pl-2' : 'pl-1',
      )}
    >
      <RulePills rules={rules} conditions={conditions} />
      <AddRule rules={rules} conditions={conditions} title={title} wide={!some} />
      {(applied || save || children) && (
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {applied && (
            <button
              type="button"
              className={cn(pillButton, 'border-line-normal text-ink hover:bg-selection border')}
              onClick={rules.clear}
            >
              <X aria-hidden />
              Limpar
            </button>
          )}
          {/* Nothing filters it and nothing changed: there is nothing to say. */}
          {save && (applied || save.onSave) && <SaveButton {...save} />}
          {children}
        </div>
      )}
    </div>
  );
}
