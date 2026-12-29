'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { FieldValue, type RecordField, type RecordRow } from '../fields';
import { problemOf } from '../fields/problem';
import type { RowPlace } from '../table';
import { inPlace } from './arrange';
import { placeName } from './place-name';

/** A new card: its name is asked for, and the rest is filled in after it exists. Enter or leaving saves; Esc, or leaving it empty, gives up. */
export function BoardDraft({
  place,
  groupField,
  subgroupField,
  fields,
  onSave,
  onClose,
}: {
  place: RowPlace;
  groupField: RecordField;
  subgroupField: RecordField | null;
  /** The lines of a whole card. Empty: only the name. */
  fields: readonly RecordField[];
  onSave: (name: string) => Promise<unknown>;
  onClose: () => void;
}) {
  const label = placeName(place);
  /** What it has already, by being made here. */
  const nobody: Pick<RecordRow, 'values'> = { values: {} };
  const born = inPlace(nobody, place, groupField, subgroupField);
  const lines = fields.filter(
    ({ key, editable, render }) => key !== 'name' && editable !== false && !render,
  );
  const input = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useLayoutEffect(() => {
    input.current?.focus({ preventScroll: true });
    // The whole card, with the name in sight when it does not fit.
    input.current?.parentElement?.scrollIntoView?.({ block: 'end', inline: 'nearest' });
    input.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, []);

  async function save() {
    if (saving) return;
    const name = input.current!.value.trim();
    if (!name) return onClose();
    setSaving(true);
    setProblem(null);
    try {
      await onSave(name);
      onClose();
    } catch (error) {
      setSaving(false);
      setProblem(
        problemOf(
          error,
          'name',
          `Não foi possível criar ${name}. Confira a conexão e tente de novo.`,
        ),
      );
    }
  }

  return (
    <div
      data-draft=""
      className={cn('bg-elevated shadow-panel shrink-0 rounded-lg', lines.length > 0 && 'pb-2')}
    >
      <input
        ref={input}
        readOnly={saving}
        aria-label={`Nome do novo registro em ${label}`}
        aria-invalid={problem !== null}
        placeholder="Escreva o nome"
        onBlur={() => {
          // A refused name stays on the screen until the person decides.
          if (problem === null) void save();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            // The save can open a window, and its first field would take the same key.
            event.preventDefault();
            void save();
          } else if (event.key === 'Escape' && !saving) onClose();
        }}
        className="text-ink placeholder:text-ink-tertiary read-only:text-ink-tertiary h-10 w-full rounded-lg bg-transparent px-3 text-[13px] font-medium outline-none"
      />
      {problem && (
        <p role="alert" className="text-state-error px-3 pb-2 text-xs">
          {problem}
        </p>
      )}
      {lines.length > 0 && (
        <div aria-hidden className="border-line text-ink-soft mx-0.5 border-t pt-0.5 text-[13px]">
          {lines.map((field) => (
            <div
              key={field.key}
              className="pointer-events-none flex h-(--card-row) items-center px-2.5"
            >
              <FieldValue field={field} value={born.values[field.key]} place="card" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
