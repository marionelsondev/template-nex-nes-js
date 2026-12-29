'use client';

import { Popover } from 'radix-ui';
import { useEffect, useEffectEvent, useId, useRef, useState, type RefObject } from 'react';
import { linkElement } from '@/lib/markdown-note';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { MentionRows, type FindMentions, type Mention } from './mention-rows';
import { changedByHand } from './note-editor';
import { eraseSelection, insertInline, readSelection, select, textBefore } from './note-dom';

/** The "@" of a text: it offers what `find` answers, and the chosen one becomes a link. */
export function NoteMentions({
  note,
  find,
}: {
  note: RefObject<HTMLDivElement | null>;
  find: FindMentions;
}) {
  /** What was typed after the "@", while the caret is there. */
  const [typed, setTyped] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  /** Put away with Esc: it only comes back with another "@". */
  const closed = useRef(false);
  const id = useId();
  const searched = useDebouncedValue(typed?.trim() ?? '', 150);
  const [found, setFound] = useState<readonly Mention[]>([]);
  const choices = typed === null ? [] : found;
  const isOpen = typed !== null;
  const search = useEffectEvent((text: string) => Promise.resolve(text).then(find));
  useEffect(() => {
    if (!isOpen) return;
    let here = true;
    const show = (answer: readonly Mention[]) => here && setFound(answer);
    // A search that fails offers nothing, and the text goes on being written.
    search(searched).then(show, () => show([]));
    return () => {
      here = false;
    };
  }, [isOpen, searched]);
  const active = Math.min(index, choices.length - 1);
  const shown = useRef(new DOMRect());
  const anchor = useRef({
    getBoundingClientRect: () => {
      const selection = window.getSelection();
      if (!selection?.rangeCount || !note.current?.contains(selection.anchorNode))
        return shown.current;
      return (shown.current = selection.getRangeAt(0).getBoundingClientRect());
    },
  });

  const read = useEffectEvent(() => {
    const root = note.current;
    const selected = root && document.activeElement === root ? readSelection(root) : null;
    const { anchor: from, focus } = selected ?? {};
    const alone = from && focus && from.line === focus.line && from.at === focus.at;
    const found = alone && /(?:^|\s)@((?!\s)[^@\n]{0,60})$/.exec(textBefore(root!, focus));
    if (!found) closed.current = false;
    const next = found && !closed.current ? found[1]! : null;
    if (next !== typed) setIndex(0);
    setTyped(next);
  });

  function choose({ name, href }: Mention) {
    const root = note.current!;
    root.focus({ preventScroll: true });
    const { focus } = readSelection(root)!;
    select(root, { line: focus.line, at: focus.at - typed!.length - 1 }, focus);
    const place = eraseSelection(root)!;
    const link = linkElement(href);
    link.append(name);
    insertInline(root, place, [link, document.createTextNode('\u00a0')]);
    setTyped(null);
    changedByHand(root);
  }

  const keys = useEffectEvent((event: KeyboardEvent) => {
    const { key } = event;
    if (event.isComposing || !choices.length) return;
    if (key === 'ArrowDown' || key === 'ArrowUp')
      setIndex((active + (key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length);
    else if (key === 'Enter' || key === 'Tab') choose(choices[active]!);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });

  useEffect(() => {
    const root = note.current!;
    const change = () => read();
    const key = (event: KeyboardEvent) => keys(event);
    root.addEventListener('keydown', key);
    for (const event of ['input', 'focus', 'blur']) root.addEventListener(event, change);
    document.addEventListener('selectionchange', change);
    return () => {
      root.removeEventListener('keydown', key);
      for (const event of ['input', 'focus', 'blur']) root.removeEventListener(event, change);
      document.removeEventListener('selectionchange', change);
    };
  }, [note]);

  const open = choices.length > 0;
  const selecting = open ? id + active : null;
  useEffect(() => {
    const root = note.current;
    if (!root || !selecting) return;
    root.setAttribute('aria-controls', id);
    root.setAttribute('aria-activedescendant', selecting);
    return () => {
      root.removeAttribute('aria-controls');
      root.removeAttribute('aria-activedescendant');
    };
  }, [note, id, selecting]);

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        closed.current = true;
        setTyped(null);
      }}
    >
      <Popover.Anchor virtualRef={anchor} />
      <Popover.Portal>
        <Popover.Content
          // The options have their own name.
          role="presentation"
          side="bottom"
          align="start"
          sideOffset={8}
          collisionPadding={8}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (note.current?.contains(event.target as Node)) event.preventDefault();
          }}
          className="z-50 outline-none"
        >
          <MentionRows id={id} choices={choices} active={active} point={setIndex} pick={choose} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
