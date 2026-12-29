import { useState } from 'react';
import { AuthField } from '@/components/auth/auth-fields';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { errorText } from '@/lib/api-client';
import { fieldError } from '@/lib/field-errors';

/** The name of a person or of an organization, with the button that saves it. */
export function NameForm({
  id,
  label,
  autoComplete,
  name,
  busy,
  error,
  onSave,
}: {
  id: string;
  label: string;
  autoComplete: 'name' | 'organization';
  name: string;
  busy: boolean;
  error: Error | null;
  onSave: (name: string) => void;
}) {
  const [draft, setDraft] = useState(name);
  const nameError = fieldError(error, 'name') ?? undefined;
  return (
    <form
      method="post"
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) onSave(draft);
      }}
    >
      {error && !nameError ? <Alert variant="destructive">{errorText(error)}</Alert> : null}
      <AuthField
        id={id}
        label={label}
        name="name"
        autoComplete={autoComplete}
        required
        value={draft}
        onChange={(event) => setDraft(event.currentTarget.value)}
        error={nameError}
      />
      <Button type="submit" disabled={busy || draft === name} aria-busy={busy}>
        Salvar
      </Button>
    </form>
  );
}
