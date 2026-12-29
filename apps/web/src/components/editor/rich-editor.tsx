'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { linesOf, select } from './note-dom';
import { NoteEditor } from './note-editor';
import { NoteMentions } from './note-mentions';
import { RichTools } from './rich-tools';
import type { TextEditorProps } from './text-editor';

export type RichEditorProps = TextEditorProps;

/** The part of `TextEditor` that is loaded only when somebody is going to write. */
export function RichEditor({
  value,
  onChange,
  'aria-label': label,
  'aria-describedby': describedBy,
  placeholder,
  className,
  invalid = false,
  autoFocus = false,
  mentions,
  toolbar = false,
}: RichEditorProps) {
  const note = useRef<HTMLDivElement>(null);
  const starts = useRef(autoFocus);
  useEffect(() => {
    const element = note.current;
    if (!starts.current || !element) return;
    starts.current = false;
    element.focus({ preventScroll: true });
    select(element, { line: linesOf(element).length - 1, at: Infinity });
  }, []);
  return (
    <>
      <NoteEditor
        ref={note}
        rich
        label={label}
        describedBy={describedBy}
        placeholder={placeholder}
        invalid={invalid}
        className={cn('rich-text', className)}
        // Inside it is a file, which ends with a line break: without it, the last empty line is lost.
        value={value && `${value}\n`}
        onChange={(text) => onChange(text.replace(/\n$/, ''))}
      />
      {mentions && <NoteMentions note={note} find={mentions} />}
      <RichTools note={note} fixed={toolbar} />
    </>
  );
}
