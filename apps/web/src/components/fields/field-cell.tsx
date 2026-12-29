'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { useToast } from '@/components/layout/toast-provider';
import { cn } from '@/lib/utils';
import { Stars } from './editors/stars';
import type { FieldEditorProps, Opening, Refusal } from './editors/types';
import { FieldEditor } from './field-editor';
import { FieldValue } from './field-value';
import { linkText, typedMoney } from './format';
import { problemOf } from './problem';
import type { FieldCellProps, FieldExit, FieldType, RecordField, RecordRow } from './types';
import { canChange, valueIn, valueOf } from './values';

/** In a table their pills go up to the line of the cell, which cuts them. */
const pills: FieldType[] = ['record', 'records', 'choice', 'choices'];
/** Why the value cannot be changed. Null: it can. */
function lockReason(field: RecordField, row: RecordRow): string | null {
  if (canChange(field, row)) return null;
  return field.editable !== false && !field.render && row.locked
    ? 'Você não pode mudar este campo aqui'
    : 'Somente leitura';
}

/** What was typed stays on the screen, as it was, until it is saved. */
function typedText(field: RecordField, row: RecordRow, draft: unknown): string | null {
  if (draft === null) return '';
  if (typeof draft !== 'string') return null;
  switch (field.type) {
    case 'money': {
      const value = row.values[field.key];
      return typedMoney(draft, value ? valueOf('money', value).currency : field.currency);
    }
    case 'link':
      return linkText(draft);
    case 'percent':
      return draft.endsWith('%') ? draft : `${draft}%`;
    case 'number':
    case 'datetime':
    case 'time':
      return draft;
    case 'date':
      // A day of the calendar is already shown by the record.
      return /^\d{4}-/.test(draft) ? null : draft;
    default:
      return null;
  }
}

/** The whole text, when the cell cuts it. */
function showCutText({ currentTarget }: PointerEvent<HTMLElement>) {
  const value = currentTarget.parentElement?.querySelector('[data-slot=field-value]');
  const cut = [...(value?.querySelectorAll('.truncate') ?? [])].find(
    (part) => part.scrollWidth > part.clientWidth,
  );
  currentTarget.title = cut?.textContent ?? '';
}

/** A value that opens its editor over itself with a click, Enter, or by typing. */
export function FieldCell({ field, row, place, onSave, onExit, trigger }: FieldCellProps) {
  const value = valueIn(row, field);
  const { type } = field;
  const lock = lockReason(field, row);
  const cell = useRef<HTMLButtonElement>(null);
  const valueId = useId();
  const latest = useRef(0);
  const [opening, setOpening] = useState<Opening | null>(null);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const toast = useToast();
  const onScreen = useRef(false);
  useEffect(() => {
    onScreen.current = true;
    return () => {
      onScreen.current = false;
    };
  }, []);

  const open = (typed = '') => setOpening({ height: cell.current?.offsetHeight ?? 0, typed });

  async function save(next: unknown, start?: unknown) {
    const turn = ++latest.current;
    setRefusal(null);
    setSent(typedText(field, row, next));
    try {
      await onSave(field, next);
      if (turn === latest.current) setSent(null);
    } catch (error) {
      // What was typed after it counts.
      if (turn !== latest.current) return;
      setSent(null);
      const message = problemOf(error, field.key, 'Não foi possível salvar.');
      if (!onScreen.current) {
        toast({ message: `${row.name} · ${field.label}: ${message}`, problem: true });
        return;
      }
      setRefusal({
        draft: next,
        start,
        message,
      });
      // Back to what was typed, unless the person is already doing something else.
      const focused = document.activeElement;
      if (type !== 'boolean' && (!focused || focused === document.body || focused === cell.current))
        open();
    }
  }

  const close: FieldEditorProps['onClose'] = (exit, change) => {
    setOpening(null);
    if (change) void save(change.value, change.start);
    else setRefusal(null);
    if (exit === null) return;
    cell.current?.focus({ preventScroll: true });
    onExit?.(exit);
  };

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const { key } = event;
    // A toggle has no editor to leave: in a table, Tab goes on from it to the next cell too.
    if (key === 'Tab' && type === 'boolean' && trigger) {
      onExit?.(event.shiftKey ? 'previous' : 'next');
      // At the end of the row, the key leaves the table.
      if (document.activeElement !== cell.current) event.preventDefault();
      return;
    }
    if (key.length !== 1 || key === ' ' || type === 'boolean') return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (type === 'rating' && !/[1-5]/.test(key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (type === 'rating') void save(Number(key));
    else open(key);
  }

  const isOn = type === 'boolean' && value === true;
  const edits: HTMLAttributes<HTMLButtonElement> =
    type === 'boolean'
      ? { role: 'checkbox', 'aria-checked': isOn, 'aria-label': field.label }
      : {
          'aria-label': `Editar ${field.label}`,
          'aria-haspopup': 'dialog',
          'aria-expanded': opening !== null,
        };
  const problemId = `${valueId}-problem`;
  const ring =
    'focus-visible:ring-ring absolute inset-0 rounded-cell outline-none focus-visible:ring-2 focus-visible:ring-inset';

  return (
    <div
      data-slot="field-cell"
      data-field={field.key}
      title={lock && !trigger && !field.render ? lock : undefined}
      className={cn(
        'group/field relative flex w-full min-w-0 items-center px-2.5',
        place === 'card' ? 'h-(--card-row)' : 'h-full min-h-9 pointer-coarse:min-h-10',
      )}
    >
      {lock && trigger && (
        <button
          {...trigger}
          type="button"
          aria-disabled
          aria-label={field.label}
          aria-describedby={valueId}
          title={lock}
          className={cn(ring, 'cursor-default')}
        />
      )}
      {!lock && (
        <button
          {...trigger}
          {...edits}
          data-invalid={refusal ? '' : undefined}
          ref={cell}
          type="button"
          aria-describedby={refusal && !opening ? `${valueId} ${problemId}` : valueId}
          onClick={() => (type === 'boolean' ? void save(!isOn) : open())}
          onKeyDown={onKeyDown}
          onPointerEnter={showCutText}
          className={cn(
            ring,
            'transition-colors duration-150',
            place === 'card' ? 'hover:bg-tint-soft' : 'hover:bg-hover',
            refusal && !opening && 'ring-state-error ring-1 ring-inset',
          )}
        />
      )}
      <div
        id={valueId}
        className={cn(
          'pointer-events-none relative flex min-w-0 flex-1 items-center',
          place === 'table' && pills.includes(type) && field.look !== 'plain' && '-mr-2.5',
        )}
      >
        {type === 'rating' && !lock ? (
          <Stars
            rating={typeof value === 'number' ? value : null}
            clearable={!field.required}
            focusable={false}
            onRate={(rating) => void save(rating)}
            className={cn(
              'pointer-events-auto',
              value == null &&
                'opacity-0 group-focus-within/field:opacity-100 group-hover/field:opacity-100 pointer-coarse:opacity-100',
            )}
          />
        ) : sent !== null ? (
          <span className="text-ink-soft text-small truncate">{sent}</span>
        ) : field.render ? (
          field.render(row)
        ) : lock && value == null ? null : (
          <FieldValue field={field} value={value} place={place} />
        )}
      </div>
      {refusal && !opening && (
        <p
          id={problemId}
          role="alert"
          className="bg-elevated text-state-error shadow-panel absolute top-full left-0 z-10 max-w-80 rounded-md px-2.5 py-1.5 text-xs"
        >
          {refusal.message}
        </p>
      )}
      {opening && (
        <FieldEditor
          cell={cell}
          field={field}
          value={value}
          place={place}
          opening={opening}
          refusal={refusal}
          onClose={close}
        />
      )}
    </div>
  );
}

const cellsOf = (root: ParentNode) =>
  [...root.querySelectorAll<HTMLElement>('[data-slot=field-cell]:not([hidden] *)')].flatMap(
    (cell) => {
      const button = cell.querySelector<HTMLButtonElement>(
        ':scope > :is([aria-haspopup], [role=checkbox])',
      );
      return button ? [{ key: cell.dataset.field, button }] : [];
    },
  );
function openButton(button: HTMLButtonElement | undefined) {
  button?.focus();
  if (button?.hasAttribute('aria-haspopup')) button.click();
}

/** The Tab key in an editor: the next field that can be changed, or the one before. */
export function openBeside(root: ParentNode | null, key: string, to: FieldExit): void {
  if (!root || to === 'stay') return;
  const cells = cellsOf(root);
  const at = cells.findIndex((cell) => cell.key === key);
  if (at >= 0) openButton(cells[at + (to === 'next' ? 1 : -1)]?.button);
}
