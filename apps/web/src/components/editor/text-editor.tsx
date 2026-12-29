'use client';

import { useEffect, useRef, useState, type ComponentType } from 'react';
import { cn } from '@/lib/utils';
import { FormattedText } from './formatted-text';
import type { FindMentions } from './mention-rows';
import type { RichEditorProps } from './rich-editor';

export { FormattedText };

/** The editor comes by itself, after the screen: until then the text is only read. */
let loaded: ComponentType<RichEditorProps> | null = null;
let loading: Promise<ComponentType<RichEditorProps>> | null = null;
export const loadTextEditor = () =>
  (loading ??= import('./rich-editor').then((module) => (loaded = module.RichEditor)));

export interface TextEditorProps {
  /** Markdown. */
  value: string;
  onChange: (value: string) => void;
  'aria-label': string;
  'aria-describedby'?: string | undefined;
  placeholder?: string | undefined;
  className?: string | undefined;
  invalid?: boolean;
  readOnly?: boolean;
  autoFocus?: boolean;
  /** With it, "@" links what it finds. */
  mentions?: FindMentions | undefined;
  /** The formatting is always in sight, under the text, and not only over what is selected. */
  toolbar?: boolean;
}

/** Text with titles, lists, check boxes, links and bold, written where it is read. */
export function TextEditor({ autoFocus = false, ...props }: TextEditorProps) {
  const [Editor, setEditor] = useState(() => loaded);
  const [starts, setStarts] = useState(autoFocus);
  const [failed, setFailed] = useState(false);
  const waits = useRef<HTMLDivElement>(null);
  const { value, placeholder, className, readOnly = false } = props;
  // The letters written right after the click are of this field, not shortcuts of the page.
  useEffect(() => {
    if (autoFocus) waits.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when it opens
  }, []);
  useEffect(() => {
    if (Editor || readOnly) return;
    let here = true;
    loadTextEditor().then(
      (found) => {
        if (!here) return;
        // Whoever is already in the field goes on in it.
        if (document.activeElement === waits.current) setStarts(true);
        setEditor(() => found);
      },
      () => {
        loading = null;
        if (here) setFailed(true);
      },
    );
    return () => {
      here = false;
    };
  }, [Editor, readOnly]);

  if (Editor && !readOnly) return <Editor {...props} autoFocus={starts} />;
  // Without the editor, the text can still be written.
  if (failed)
    return (
      <textarea
        aria-label={props['aria-label']}
        aria-describedby={props['aria-describedby']}
        aria-invalid={props.invalid || undefined}
        placeholder={placeholder}
        value={value}
        onChange={(event) => props.onChange(event.target.value)}
        className={cn(
          'placeholder:text-ink-tertiary field-sizing-content resize-none bg-transparent outline-none',
          className,
        )}
      />
    );
  return (
    <div
      ref={waits}
      role="textbox"
      aria-multiline="true"
      aria-readonly={readOnly || undefined}
      aria-label={props['aria-label']}
      aria-describedby={props['aria-describedby']}
      tabIndex={0}
      // Who writes before the editor arrives loses no letter.
      onKeyDown={(event) => {
        const { key, ctrlKey, metaKey, altKey } = event;
        if (readOnly || key.length > 1 || ctrlKey || metaKey || altKey) return;
        event.preventDefault();
        props.onChange(value + key);
      }}
      className={cn('outline-none', className)}
    >
      {value ? (
        <FormattedText text={value} />
      ) : (
        <span className="text-ink-tertiary">{placeholder}</span>
      )}
    </div>
  );
}
