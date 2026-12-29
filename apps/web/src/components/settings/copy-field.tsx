'use client';

import { useId, useState } from 'react';
import { FieldLabel } from '@/components/base/field-label';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** Copies a text and says whether it worked, for a screen reader too. */
export function CopyButton({ text, label = 'Copiar' }: { text: string; label?: string }) {
  const [state, setState] = useState<'copied' | 'error' | null>(null);
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setState('copied'),
      () => setState('error'),
    );
  return (
    <>
      <Button type="button" variant="outline" size="lg" onClick={() => void copy()}>
        {state === 'copied' ? 'Copiado' : label}
      </Button>
      <span role="status" className={state === 'error' ? 'text-destructive text-sm' : 'sr-only'}>
        {state === 'copied' ? 'Copiado.' : null}
        {state === 'error' ? 'Não foi possível copiar. Selecione o texto e copie.' : null}
      </span>
    </>
  );
}

/** A value to take elsewhere, only for reading. */
export function CopyField({ label, value }: { label: string; value: string }) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id={id}
          value={value}
          readOnly
          className="h-10 min-w-40 flex-1 font-mono"
          onFocus={(event) => event.currentTarget.select()}
        />
        <CopyButton text={value} />
      </div>
    </div>
  );
}

/** What is shown once only closes after this. */
export function KeptCheckbox({
  label,
  onChange,
}: {
  label: string;
  onChange: (kept: boolean) => void;
}) {
  return (
    <label className="text-body flex items-center gap-2">
      <input
        type="checkbox"
        className="accent-primary size-4 shrink-0"
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      {label}
    </label>
  );
}
