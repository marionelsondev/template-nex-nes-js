'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { FieldLabel } from '@/components/base/field-label';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { fieldError } from '@/lib/field-errors';
import { cn } from '@/lib/utils';

/** Text of a field of the sent form (empty if the field does not exist). */
export function formText(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
}

const AUTH_FIELDS = ['name', 'email', 'code', 'password'] as const;
type AuthFieldName = (typeof AUTH_FIELDS)[number];

/** What the API said about each field. Any other refusal goes on the form alert. */
export function authFieldErrors(error: unknown): Partial<Record<AuthFieldName, string>> {
  const errors: Partial<Record<AuthFieldName, string>> = {};
  for (const name of AUTH_FIELDS) {
    const message = fieldError(error, name);
    if (message) errors[name] = message;
  }
  return errors;
}

const LABEL_CLASS = 'text-ink-muted phone:text-sm text-xs font-normal';

function FieldError({ id, children }: { id: string; children: string | undefined }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="text-small phone:text-sm text-state-error">
      {children}
    </p>
  );
}

/** What the control gets to say is mandatory and that you are wrong. */
function fieldState(id: string, required: boolean | undefined, error: string | undefined) {
  return {
    'aria-required': required ? ('true' as const) : undefined,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : undefined,
  };
}

/**
 * Text field of the access screens, with the `<label>` attached to the field. `required` puts the
 * mandatory mark (the API is the one that requires it) and `error' shows the notice
 * in the field.
 */
export function AuthField({
  id,
  label,
  required,
  error,
  className,
  ...props
}: { id: string; label: string; required?: boolean; error?: string } & Omit<
  ComponentProps<typeof Input>,
  'id' | 'required'
>) {
  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={id} required={required} className={LABEL_CLASS}>
        {label}
      </FieldLabel>
      <Input
        className={cn('h-10 bg-transparent px-2.5', className)}
        id={id}
        {...fieldState(id, required, error)}
        {...props}
      />
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

/**
 * Password field with display and hide button. No password rule here: size and format checker is
 * API.
 */
export function PasswordField({
  id,
  autoComplete,
  label = 'Senha',
  required,
  error,
}: {
  id: string;
  autoComplete: 'current-password' | 'new-password';
  label?: string;
  required?: boolean;
  error?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={id} required={required} className={LABEL_CLASS}>
        {label}
      </FieldLabel>
      <div className="relative">
        <Input
          id={id}
          name="password"
          required={required}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          enterKeyHint="go"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="phone:!pr-13 h-10 bg-transparent pr-10 pl-2.5"
          {...fieldState(id, required, error)}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="text-ink-muted phone:right-0.5 phone:size-11 phone:[&_svg]:size-5 absolute top-1/2 right-1 -translate-y-1/2"
          aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? (
            <EyeOff className="size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4" aria-hidden="true" />
          )}
        </Button>
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}
