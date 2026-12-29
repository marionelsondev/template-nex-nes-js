'use client';

import { Check, Unlink } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { addressOf } from './note-rich';

/** A round button of the bar over the text. */
export const toolButton =
  'text-ink-soft hover:bg-menu-active hover:text-ink aria-pressed:bg-menu-active aria-pressed:text-ink focus-visible:ring-ring grid size-6 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-40 pointer-coarse:size-10 [&_svg]:size-4';

/** Where the address of a link is written. Null: it is no longer a link. */
export function LinkField({
  href,
  onSave,
}: {
  href: string;
  onSave: (href: string | null) => void;
}) {
  const [refused, setRefused] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // In a narrow window it is a sheet, which cannot have the focus in its first frames.
    let frame = 0;
    const focus = (left: number) => {
      field.current?.focus({ preventScroll: true });
      if (document.activeElement !== field.current && left > 0)
        frame = requestAnimationFrame(() => focus(left - 1));
    };
    focus(20);
    return () => cancelAnimationFrame(frame);
  }, []);
  const save = () => {
    const typed = field.current!.value;
    const address = addressOf(typed);
    if (address || !typed.trim()) onSave(address);
    else setRefused(true);
  };
  return (
    <div className="flex items-center gap-1 px-1.25 py-[4.5px]">
      <input
        ref={field}
        inputMode="url"
        defaultValue={href}
        aria-label="Endereço do link"
        aria-invalid={refused || undefined}
        placeholder="Cole ou digite um link"
        onChange={() => setRefused(false)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          event.preventDefault();
          save();
        }}
        className="placeholder:text-ink-tertiary aria-invalid:text-state-error h-6 w-52 bg-transparent px-2 outline-none pointer-coarse:h-10 pointer-coarse:text-base"
      />
      <button type="button" aria-label="Aplicar link" onClick={save} className={toolButton}>
        <Check aria-hidden="true" />
      </button>
      {href && (
        <button
          type="button"
          aria-label="Tirar link"
          onClick={() => onSave(null)}
          className={toolButton}
        >
          <Unlink aria-hidden="true" />
        </button>
      )}
      {refused && (
        <span role="alert" className="sr-only">
          Este endereço não abre como link
        </span>
      )}
    </div>
  );
}
