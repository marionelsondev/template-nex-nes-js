'use client';

import { X } from 'lucide-react';
import { useRef, type ReactNode, type Ref } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { inSentence } from '@/lib/in-sentence';
import type { FilterOperator } from '../fields';
import { dropdownItem, menuSurface } from '../fields/menu';
import { ChoiceValue, DateValue, TextValue } from './condition-value';
import {
  isUnfinished,
  noFilterValue,
  operatorName,
  valueKind,
  withOperator,
  type Condition,
  type FilterRule,
} from './rules';

const part =
  'hover:bg-selection hover:text-ink focus-visible:bg-selection focus-visible:text-ink data-[state=open]:text-ink outline-none';

/** Field, operator, value and remove, in one piece. The name of the field is never cut. */
export function Pill({
  label,
  onRemove,
  children,
  ref,
}: {
  label: string;
  /** Left out, the value has its own way of being taken out. */
  onRemove?: (() => void) | undefined;
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}) {
  const remove = `Remover filtro de ${label}`;
  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      className="border-[light-dark(var(--color-line-normal),var(--color-line))] divide-[light-dark(var(--color-line-normal),var(--color-line))] flex min-h-[31px] pointer-coarse:min-h-[42px] max-w-full min-w-0 items-stretch divide-x overflow-hidden rounded-xl border text-[13px]"
    >
      <span className="text-ink flex shrink-0 items-center pr-1.5 pl-2 whitespace-nowrap">
        {label}
      </span>
      {children}
      {onRemove && (
        <button
          type="button"
          title={remove}
          aria-label={remove}
          onClick={onRemove}
          className={cn(
            part,
            'text-ink-tertiary grid w-7 shrink-0 pointer-coarse:w-[42px] place-items-center',
          )}
        >
          <X aria-hidden className="size-2.5" />
        </button>
      )}
    </div>
  );
}

function Operator({
  condition,
  rule,
  onChange,
}: {
  condition: Condition;
  rule: FilterRule;
  onChange: (rule: FilterRule) => void;
}) {
  const said = operatorName(rule.op, condition);
  /** The value is asked for next, and the focus is its. */
  const asks = useRef(false);
  function choose(op: FilterOperator) {
    const next = withOperator(rule, op, condition);
    asks.current = isUnfinished(next);
    if (op !== rule.op) onChange(next);
  }
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Operador de ${condition.label}: ${said}`}
          className={cn(part, 'text-ink-tertiary shrink-0 px-1.5 whitespace-nowrap')}
        >
          {inSentence(said)}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="center"
        sideOffset={8}
        collisionPadding={8}
        onCloseAutoFocus={(event) => {
          if (asks.current) event.preventDefault();
          asks.current = false;
        }}
        className={cn(menuSurface, 'w-[146px] min-w-0 p-2')}
      >
        {condition.operators.map((op) => (
          <DropdownMenuItem
            key={op}
            aria-current={op === rule.op || undefined}
            className={cn(dropdownItem, 'h-auto min-h-7.5 leading-[13px]')}
            onSelect={() => choose(op)}
          >
            {operatorName(op, condition)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ConditionPill({
  condition,
  rule,
  fresh,
  onChange,
  onRemove,
  ref,
}: {
  /** Undefined: the field is gone, and the rule no longer counts. */
  condition: Condition | undefined;
  rule: FilterRule;
  fresh: boolean;
  onChange: (rule: FilterRule) => void;
  onRemove: () => void;
  ref?: Ref<HTMLDivElement>;
}) {
  if (!condition) return <Pill label="Campo que não existe mais" onRemove={onRemove} />;
  const { op } = rule;
  const asked = !noFilterValue(op);
  const kind = valueKind(condition);
  const value = { condition, rule, fresh, onChange };
  return (
    <Pill
      ref={ref}
      label={condition.label}
      onRemove={asked && kind === 'choice' && rule.value ? undefined : onRemove}
    >
      <Operator condition={condition} rule={rule} onChange={onChange} />
      {asked && (
        <div className="flex min-w-0 items-stretch" key={kind}>
          {kind === 'choice' ? (
            <ChoiceValue {...value} onEmpty={onRemove} />
          ) : kind === 'date' ? (
            <DateValue {...value} />
          ) : (
            <TextValue {...value} />
          )}
        </div>
      )}
    </Pill>
  );
}
