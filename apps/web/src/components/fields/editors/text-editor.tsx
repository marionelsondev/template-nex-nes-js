import { useState, type FocusEvent, type HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { currencySymbol, DEFAULT_CURRENCY, groupTyped } from '../format';
import type { FieldType } from '../types';
import { valueOf } from '../values';
import { CurrencyChoice } from './currency-choice';
import type { EditorProps } from './types';

const keyboards: Partial<Record<FieldType, HTMLAttributes<HTMLElement>['inputMode']>> = {
  number: 'decimal',
  percent: 'decimal',
  money: 'decimal',
  email: 'email',
  phone: 'tel',
  link: 'url',
};
const examples = (type: FieldType): string | undefined =>
  ({
    time: '09:30',
    datetime: '25/02/2027 09:30',
    link: 'exemplo.com.br',
    phone: '(11) 99999-0000',
    email: 'nome@exemplo.com',
  })[type as string];

export function cursorAtEnd({ target }: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
  target.setSelectionRange(target.value.length, target.value.length);
}

/** Groups the thousands in the input itself, and keeps the cursor before the same digits. */
function groupInput(input: HTMLInputElement, before: string) {
  const text = groupTyped(input.value, before);
  if (text === input.value) return;
  const digits = (part: string) => part.replaceAll(/\D/g, '').length;
  const after = digits(input.value.slice(input.selectionStart ?? input.value.length));
  let cursor = text.length;
  while (cursor > 0 && digits(text.slice(cursor)) < after) cursor -= 1;
  input.value = text;
  input.setSelectionRange(cursor, cursor);
}

/** Everything that is typed. It goes on as it is: whoever saves it reads it. */
export function TextEditor({ field, value, draft, onDraft, onPick, problem }: EditorProps) {
  const { type } = field;
  const money = type === 'money' && value ? valueOf(type, value) : null;
  const currency = money?.currency ?? field.currency ?? DEFAULT_CURRENCY;
  const [choosing, choose] = useState(false);
  const input = {
    'aria-label': field.label,
    ...problem,
    autoFocus: true,
    autoComplete: 'off',
    value: typeof draft === 'string' ? draft : '',
    onFocus: cursorAtEnd,
    className:
      'text-ink placeholder:text-ink-faint field-sizing-content min-w-0 flex-1 bg-transparent outline-none',
  };
  const line = 'text-small flex min-h-9 items-center gap-1 px-2.5';
  if (choosing && money)
    return (
      <CurrencyChoice
        current={currency}
        // The number stays, and only its currency changes.
        onChoose={(next) =>
          next === currency ? choose(false) : onPick({ ...money, currency: next })
        }
      />
    );
  if (type === 'longText')
    return (
      <div className={line}>
        <textarea
          {...input}
          rows={1}
          onChange={(event) => onDraft(event.target.value || null)}
          className={cn(input.className, 'max-h-[318px] resize-none py-[9px] leading-[18px]')}
        />
      </div>
    );
  return (
    <div className={line}>
      {type === 'money' &&
        (money ? (
          <button
            type="button"
            aria-label="Mudar moeda"
            title="Mudar moeda"
            onClick={() => choose(true)}
            className="text-ink-tertiary hover:text-ink focus-visible:ring-ring shrink-0 rounded-xs outline-none focus-visible:ring-2"
          >
            {currencySymbol(currency)}
          </button>
        ) : (
          <span className="text-ink-tertiary shrink-0">{currencySymbol(currency)}</span>
        ))}
      <input
        {...input}
        type="text"
        inputMode={keyboards[type]}
        enterKeyHint="done"
        autoCapitalize={type === 'link' || type === 'email' ? 'none' : undefined}
        placeholder={examples(type)}
        onChange={({ target }) => {
          if (type === 'money') groupInput(target, input.value);
          onDraft(target.value || null);
        }}
      />
      {type === 'percent' && <span className="text-ink-tertiary shrink-0">%</span>}
    </div>
  );
}
