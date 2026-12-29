'use client';

import { X } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { NameAvatar } from '@/components/base/name-avatar';
import { matches } from '@/lib/matches';
import { cn } from '@/lib/utils';
import { contacts } from '@/mock/messages';
import { splitRecipients, uniqueEmails } from './mail';

const SHOWN = 6;

/** The addresses of a field: written, pasted or chosen among who is already known. */
export function MailRecipients({
  label,
  emails,
  pending,
  onChange,
  autoFocus,
  trailing,
}: {
  label: string;
  emails: string[];
  /** What is being typed and is not an address yet. */
  pending: string;
  onChange: (emails: string[], pending: string) => void;
  autoFocus?: boolean;
  trailing?: ReactNode;
}) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const [chosen, setChosen] = useState<{ of: string; index: number } | null>(null);
  const searching = focused && pending.trim().length > 1;
  const found = searching
    ? contacts
        .filter(
          ({ name, email }) =>
            !emails.includes(email) && (matches(name, pending) || matches(email, pending)),
        )
        .slice(0, SHOWN)
    : [];
  const open = found.length > 0;
  // Enter takes the first one only while what is written is not an address.
  const active = chosen?.of === pending ? chosen.index : pending.includes('@') ? -1 : 0;
  const commit = (text: string) =>
    onChange(uniqueEmails([...emails, ...splitRecipients(text)]), '');

  return (
    <div className="border-line relative flex items-start gap-2 border-b px-4 py-1.5">
      <label htmlFor={id} className="text-ink-tertiary text-body w-12 shrink-0 py-1">
        {label}
      </label>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
        {emails.map((email) => (
          <span
            key={email}
            className="rounded-pill border-line bg-surface-sunken text-ink text-caption inline-flex h-6 max-w-[calc(100%-0.75rem)] items-center gap-1 border pr-1 pl-2"
          >
            <span className="truncate">{email}</span>
            <button
              type="button"
              aria-label={`Remover ${email}`}
              className="hover:bg-ink/10 grid size-4 shrink-0 place-items-center rounded-full"
              onClick={() =>
                onChange(
                  emails.filter((one) => one !== email),
                  pending,
                )
              }
            >
              <X className="size-3" aria-hidden />
            </button>
          </span>
        ))}
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? `${id}-list` : undefined}
          aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
          aria-autocomplete="list"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          autoFocus={autoFocus}
          value={pending}
          className={cn(
            'text-body h-7 flex-1 bg-transparent outline-none',
            // With the addresses there, an empty field needs only the room the address leaves it.
            emails.length && !pending ? 'min-w-2' : 'min-w-24',
          )}
          onFocus={() => setFocused(true)}
          onChange={({ target: { value } }) => {
            // A comma or semicolon ends an address; a space only after a complete one.
            if (/[,;\n]|\S@\S+\s$/.test(value)) commit(value);
            else onChange(emails, value);
          }}
          onKeyDown={(event) => {
            const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
            if (open && step) {
              event.preventDefault();
              const index = active < 0 && step < 0 ? found.length - 1 : active + step;
              setChosen({ of: pending, index: (index + found.length) % found.length });
            } else if (
              event.key === 'Enter' &&
              !event.ctrlKey &&
              !event.metaKey &&
              pending.trim()
            ) {
              event.preventDefault();
              commit((open && found[active]?.email) || pending);
            } else if (event.key === 'Backspace' && !pending && emails.length) {
              onChange(emails.slice(0, -1), '');
            }
          }}
          onBlur={() => {
            setFocused(false);
            if (pending.trim()) commit(pending);
          }}
        />
      </div>
      {trailing}
      {open && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label="Contatos"
          className="bg-elevated border-line shadow-panel absolute top-full right-4 left-16 z-20 -mt-1 rounded-xl border p-1.5"
        >
          {found.map(({ id: person, name, email }, index) => (
            <li
              key={person}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === active}
              // The focus stays in the field.
              onMouseDown={(event) => event.preventDefault()}
              onMouseMove={() => index !== active && setChosen({ of: pending, index })}
              onClick={() => commit(email)}
              className="aria-selected:bg-menu-active text-body flex h-8 cursor-pointer items-center gap-2 rounded-lg px-2"
            >
              <NameAvatar name={name} seed={person} className="size-5 text-[9px]" />
              <span className="min-w-0 shrink-0 truncate font-medium">{name}</span>
              <span className="text-ink-tertiary min-w-0 truncate">{email}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
