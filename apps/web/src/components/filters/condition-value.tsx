'use client';

import { X } from 'lucide-react';
import { useState } from 'react';
import { NameAvatar } from '@/components/base/name-avatar';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { toneClass } from '../fields';
import { menuSurface } from '../fields/menu';
import { ChoiceMark } from '../fields/value-parts';
import { FilterDatePicker } from './filter-date-picker';
import { preservePickerFocus } from './filter-menu';
import {
  NO_VALUE,
  numeric,
  ruleAmount,
  ruleMoney,
  ruleValues,
  type Condition,
  type FilterRule,
} from './rules';
import { ValueMenu, type ValueOption } from './value-menu';

/** What a condition accepts, as options of a menu. */
const choiceOptions = ({ choices = [], type }: Condition): ValueOption[] =>
  choices.map((choice) => {
    const { id, label, icon, color, group } = choice;
    const link = (type === 'record' || type === 'records') && id !== NO_VALUE;
    return {
      key: id,
      label: group ? `${group} / ${label}` : label,
      name: label,
      color: icon ? undefined : color,
      group,
      icon: icon ? (
        <ChoiceMark choice={choice} />
      ) : (
        link && <NameAvatar name={label} className="size-5 rounded-[40%] text-[9px]" />
      ),
    };
  });

interface ValueProps {
  condition: Condition;
  rule: FilterRule;
  /** Just added: the value is asked for at once. */
  fresh: boolean;
  onChange: (rule: FilterRule) => void;
}

/** One of the chosen, in the color it has in the records, and the way to take it out. */
function ValueTag({ option, onRemove }: { option: ValueOption; onRemove: () => void }) {
  const { name, icon, color } = option;
  const remove = `Tirar ${name}`;
  return (
    <span
      className={cn(
        'pointer-events-none relative z-1 flex h-[23px] min-w-0 items-center gap-0.5 rounded-pill px-1.5',
        color ? toneClass(color) : 'bg-selection text-ink',
      )}
    >
      {icon && <span className="mr-0.5 flex shrink-0 [&>*]:size-4">{icon}</span>}
      <span className="max-w-60 truncate">{name}</span>
      <button
        type="button"
        aria-label={remove}
        title={remove}
        onClick={onRemove}
        className="focus-visible:ring-ring pointer-events-auto -mr-1 grid size-5 shrink-0 place-items-center rounded-full opacity-50 outline-none hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2"
      >
        <X aria-hidden className="size-2.5" />
      </button>
    </span>
  );
}

export function ChoiceValue({
  condition,
  rule,
  fresh,
  onChange,
  onEmpty,
}: ValueProps & {
  /** The last one was taken out in the pill itself. */
  onEmpty: () => void;
}) {
  const [open, setOpen] = useState(fresh);
  const options = choiceOptions(condition);
  const ids = ruleValues(rule.value);
  // One that is no longer offered is still counted.
  const chosen = ids.map(
    (id) => options.find(({ key }) => key === id) ?? { key: id, label: 'Outro', name: 'Outro' },
  );
  const many = rule.op === 'in' || rule.op === 'notIn';
  const yesOrNo = condition.type === 'boolean';
  const label = `Valor de ${condition.label}`;
  const names = chosen.map(({ name }) => name).join(', ');

  function choose(id: string) {
    if (!many) {
      setOpen(false);
      onChange({ ...rule, value: id });
      return;
    }
    const next = ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
    onChange({ ...rule, value: next.join(',') });
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div className="relative flex min-w-0 flex-wrap items-center gap-0.5 px-[3px] py-[3px]">
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={names ? `${label}: ${names}` : label}
              className={cn(
                'hover:bg-selection focus-visible:bg-selection outline-none',
                chosen.length
                  ? 'absolute inset-0'
                  : 'text-ink-tertiary data-[state=open]:text-ink -my-[3px] h-[29px] px-1.5',
              )}
            >
              {chosen.length ? null : 'escolher'}
            </button>
          </PopoverTrigger>
          {chosen.map((option) => (
            <ValueTag
              key={option.key}
              option={option}
              onRemove={() => {
                const next = ids.filter((id) => id !== option.key);
                if (next.length) onChange({ ...rule, value: next.join(',') });
                else onEmpty();
              }}
            />
          ))}
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="center"
        sideOffset={8}
        collisionPadding={8}
        aria-label={label}
        onCloseAutoFocus={preservePickerFocus}
        className={cn(menuSurface, 'flex flex-col gap-0 p-2', yesOrNo ? 'w-[146px]' : 'w-[300px]')}
      >
        <ValueMenu
          label={label}
          search={!yesOrNo}
          options={options}
          chosen={ids}
          onChoose={choose}
        />
      </PopoverContent>
    </Popover>
  );
}

export function DateValue({ rule, fresh, onChange }: ValueProps) {
  if (rule.op !== 'between')
    return (
      <FilterDatePicker
        // Another operator asks for the date again, while there is none.
        key={rule.op}
        label="Selecionar data"
        value={rule.value}
        startOpen={fresh}
        onChange={(value) => onChange({ field: rule.field, op: rule.op, value })}
      />
    );
  return (
    <>
      <FilterDatePicker
        key={rule.op}
        label="De"
        value={rule.value}
        startOpen={fresh && !rule.value}
        onChange={(value) => onChange({ ...rule, value })}
      />
      <span aria-hidden className="text-ink-tertiary self-center">
        –
      </span>
      <FilterDatePicker
        // The second day is asked for right after the first one.
        key={rule.value}
        label="Até"
        value={rule.to ?? ''}
        startOpen={fresh && !!rule.value && !rule.to}
        onChange={(to) => onChange({ ...rule, to })}
      />
    </>
  );
}

/** Written. It counts after Enter, or when the field is left. */
export function TextValue({ condition, rule, fresh, onChange }: ValueProps) {
  const money = condition.type === 'money';
  const start = money ? ruleAmount(rule.value) : rule.value;
  const [text, setText] = useState(start);
  const [saved, setSaved] = useState(start);
  const [typing, setTyping] = useState(false);
  if (saved !== start) {
    setSaved(start);
    setText(start);
  }
  const apply = () => {
    const value = text.trim();
    if (value !== start) onChange({ ...rule, value });
  };
  return (
    <input
      data-filter-value
      autoFocus={fresh}
      aria-label={`Valor de ${condition.label}`}
      title={
        rule.op === 'in' || rule.op === 'containsAny' ? 'Separe os valores por vírgulas' : undefined
      }
      // Money has its currency, but not while it is typed.
      value={money && !typing ? ruleMoney(text, condition.currency) : text}
      onFocus={() => setTyping(true)}
      inputMode={numeric.includes(condition.type) ? 'decimal' : 'text'}
      onChange={(event) => setText(event.target.value)}
      onBlur={() => {
        setTyping(false);
        apply();
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Enter') {
          event.preventDefault();
          apply();
        }
        if (event.key === 'Escape') {
          event.preventDefault();
          setText(start);
        }
      }}
      className="focus:bg-selection field-sizing-content h-full max-w-60 min-w-10 bg-transparent px-2 outline-none"
    />
  );
}
