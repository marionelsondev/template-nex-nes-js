import { Star, X } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { cursorAtEnd } from './text-editor';
import type { EditorProps } from './types';

const KINDS = [
  { value: 'work', label: 'Comercial' },
  { value: 'home', label: 'Residencial' },
  { value: 'mobile', label: 'Celular' },
  { value: 'other', label: 'Outro' },
];

interface Item {
  email?: string;
  value?: string;
  label?: string;
  isPrimary: boolean;
}
const small =
  'text-ink-tertiary hover:text-ink focus-visible:ring-ring grid size-6 shrink-0 place-items-center rounded-sm outline-none focus-visible:ring-2';

/** The e-mails or the phones of a person: each one with its kind, and one of them the main one. */
export function ReachListEditor({ field, draft, onDraft, typed, problem }: EditorProps) {
  const isEmail = field.type === 'emails';
  const key = isEmail ? 'email' : 'value';
  const options = isEmail ? KINDS.filter(({ value }) => value !== 'mobile') : KINDS;
  const [items, setItems] = useState<Item[]>(() => {
    const saved = draft as Item[];
    if (!typed) return saved;
    return [...saved, start(typed)];
  });
  /** Whoever saves chooses the main one, when none is marked. */
  function start(text = ''): Item {
    return { [key]: text, isPrimary: false };
  }
  function change(next: Item[]) {
    setItems(next);
    onDraft(next.filter((item) => item[key]?.trim()));
  }
  const update = (index: number, part: Partial<Item>) =>
    change(items.map((item, at) => (at === index ? { ...item, ...part } : item)));

  // One more line at the end, always empty: typing in it adds.
  return (
    <div className="flex max-h-[336px] w-[392px] max-w-full flex-col gap-0.5 overflow-y-auto p-[5px]">
      {[...items, start()].map((item, index) => {
        const isNew = index === items.length;
        const text = item[key] ?? '';
        const name = isEmail ? `E-mail ${index + 1}` : `Telefone ${index + 1}`;
        return (
          <div
            key={index}
            className="text-small flex h-[30px] items-center gap-1 rounded-md pr-0.5 pl-[5px]"
          >
            <input
              {...(isNew ? {} : problem)}
              aria-label={isNew ? `Adicionar em ${field.label}` : name}
              type="text"
              inputMode={isEmail ? 'email' : 'tel'}
              autoCapitalize="none"
              autoComplete="off"
              autoFocus={typed ? index === items.length - 1 : index === 0}
              onFocus={cursorAtEnd}
              placeholder={isNew ? 'Adicionar' : undefined}
              value={text}
              onChange={({ target }) =>
                isNew
                  ? change([...items, start(target.value)])
                  : update(index, { [key]: target.value })
              }
              className="text-ink placeholder:text-ink-faint min-w-0 flex-1 self-stretch bg-transparent outline-none"
            />
            {!isNew && (
              <>
                <select
                  aria-label={`Tipo de ${name}`}
                  value={item.label ?? ''}
                  onChange={({ target }) => update(index, { label: target.value })}
                  className="text-ink-tertiary hover:text-ink focus-visible:ring-ring shrink-0 cursor-pointer appearance-none self-stretch rounded-sm bg-transparent px-1 text-xs outline-none focus-visible:ring-2"
                >
                  {!item.label && (
                    <option value="" hidden>
                      Tipo
                    </option>
                  )}
                  {options.map((option) => (
                    <option key={option.value} value={option.value} className="bg-elevated">
                      {option.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-pressed={item.isPrimary}
                  aria-label={`Principal: ${name}`}
                  title="Principal"
                  onClick={() =>
                    change(items.map((other, at) => ({ ...other, isPrimary: at === index })))
                  }
                  className={small}
                >
                  <Star
                    aria-hidden
                    className={cn('size-3.5', item.isPrimary && 'text-ink-soft fill-current')}
                  />
                </button>
                <button
                  type="button"
                  aria-label={`Remover ${name}`}
                  onClick={() => change(items.filter((_, at) => at !== index))}
                  className={small}
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
