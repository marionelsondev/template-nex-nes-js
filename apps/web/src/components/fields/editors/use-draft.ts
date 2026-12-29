import { useId, useRef, useState } from 'react';
import { isTyped } from '../format';
import type { FieldExit } from '../types';
import { draftOf, withMain } from '../values';
import type { EditorChange, EditorProps, FieldEditorProps } from './types';

/** The same record may come with more or less said about it. */
const plain = (value: unknown) =>
  JSON.stringify(value, (_, part: unknown) =>
    part && typeof part === 'object' && 'id' in part && 'name' in part
      ? part.id || part.name
      : part,
  );
const same = (one: unknown, other: unknown) => plain(one) === plain(other);

/** What is being typed, and the end of it: the same value is not saved. */
export function useDraft(
  { field, value, opening, refusal, onClose }: FieldEditorProps,
  /** Only the main e-mail or phone is typed. */
  mainOnly = false,
) {
  const problemId = useId();
  const ended = useRef(false);
  const [initial] = useState(() => (refusal ? refusal.start : draftOf(field, value)));
  const [draft, setDraft] = useState(() => {
    if (opening.typed && isTyped(field.type)) return opening.typed;
    if (opening.typed && mainOnly) return withMain(field.type, initial, opening.typed);
    return refusal ? refusal.draft : initial;
  });

  /** A click outside moves the focus too, and would end it twice. */
  function end(exit: FieldExit | null, change?: EditorChange) {
    if (ended.current) return;
    ended.current = true;
    onClose(exit, change);
  }
  function finish(exit: FieldExit | null, next: unknown = draft) {
    // Leaving what was already refused gives it up, instead of asking for the same refusal.
    const known = same(next, initial) || (exit === null && refusal && same(next, refusal.draft));
    end(exit, known ? undefined : { value: next, start: initial });
  }
  const editor: EditorProps = {
    field,
    value,
    draft,
    onDraft: setDraft,
    onPick: (next, exit = 'stay') => finish(exit, next),
    typed: opening.typed,
    problem: refusal ? { 'aria-invalid': true, 'aria-describedby': problemId } : {},
  };
  return { editor, finish, cancel: () => end('stay'), dirty: !same(draft, initial), problemId };
}
