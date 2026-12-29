'use client';

import {
  Bold,
  Italic,
  Link,
  List,
  ListChecks,
  ListOrdered,
  Strikethrough,
  type LucideIcon,
} from 'lucide-react';
import {
  Fragment,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type RefObject,
} from 'react';
import { noteMarkdown, noteNodes } from '@/lib/markdown-note';
import { markdownFromHtml } from '@/lib/markdown-paste';
import { cn } from '@/lib/utils';
import {
  copySelection,
  formatWritten,
  indentLines,
  noteMarks,
  pasteMarkdown,
  runNoteCommand,
  severalLines,
  takeOver,
  type NoteCommand,
} from './note-commands';
import { eraseSelection, linesOf, readSelection, revealCaret, select, tidy } from './note-dom';
import { NoteHistory } from './note-history';
import { edgeOf, leaveEdge, switchCheck, tidyRules, type Edge } from './note-rich';

interface Button {
  command: NoteCommand;
  icon: LucideIcon | null;
  label: string;
}
const groups: Button[][] = [
  [
    { command: 'bold', icon: Bold, label: 'Negrito' },
    { command: 'italic', icon: Italic, label: 'Itálico' },
  ],
  [
    { command: 'h1', icon: null, label: 'Título 1' },
    { command: 'h2', icon: null, label: 'Título 2' },
    { command: 'h3', icon: null, label: 'Título 3' },
  ],
  [
    { command: 'ul', icon: List, label: 'Lista' },
    { command: 'ol', icon: ListOrdered, label: 'Lista numerada' },
  ],
];
const richGroups: Button[][] = [
  [...groups[0]!, { command: 'strike', icon: Strikethrough, label: 'Riscado' }],
  groups[1]!,
  [...groups[2]!, { command: 'check', icon: ListChecks, label: 'Caixa de marcar' }],
];

const barButton =
  'text-ink-tertiary hover:text-ink aria-pressed:text-ink focus-visible:ring-ring grid size-9 shrink-0 place-items-center rounded-lg outline-none focus-visible:ring-2 disabled:pointer-events-none pointer-coarse:size-10';

const NONE: ReadonlySet<NoteCommand> = new Set();

export function NoteToolbar({
  note,
  onLink,
}: {
  note: RefObject<HTMLDivElement | null>;
  /** Of a rich text, which has more to format. */
  onLink?: () => void;
}) {
  const [marks, setMarks] = useState(NONE);
  useEffect(() => {
    const read = () => setMarks(note.current ? noteMarks(note.current) : NONE);
    // Ctrl+B with nothing selected changes no selection.
    const events = ['selectionchange', 'keyup', 'click'];
    events.forEach((event) => document.addEventListener(event, read));
    return () => events.forEach((event) => document.removeEventListener(event, read));
  }, [note]);
  const inTitle = marks.has('h1') || marks.has('h2') || marks.has('h3');
  return (
    <div
      role="toolbar"
      aria-label="Formatação"
      className="flex items-center gap-0.5"
      // The selection stays in the text.
      onMouseDown={(event) => event.preventDefault()}
    >
      {onLink ? (
        <button type="button" aria-label="Link" onClick={onLink} className={barButton}>
          <Link aria-hidden="true" className="size-5" />
        </button>
      ) : null}
      {(onLink ? richGroups : groups).map((group, index) => (
        <Fragment key={group[0]!.command}>
          {index > 0 ? <span aria-hidden="true" className="bg-line-normal mx-1 h-4 w-px" /> : null}
          {group.map(({ command, icon: Icon, label }) => (
            <button
              key={command}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={marks.has(command)}
              // A title is already bold.
              disabled={command === 'bold' && inTitle}
              onClick={() => {
                if (!note.current) return;
                note.current.focus({ preventScroll: true });
                runNoteCommand(note.current, command);
                changedByHand(note.current);
              }}
              className={barButton}
            >
              {Icon ? (
                <Icon
                  aria-hidden="true"
                  className={cn(
                    index === 0 ? 'size-4.5' : 'size-5.5',
                    command === 'bold' && '[stroke-width:3]!',
                  )}
                />
              ) : (
                <span className="text-[13px] leading-none font-semibold uppercase">{command}</span>
              )}
            </button>
          ))}
        </Fragment>
      ))}
    </div>
  );
}

/** What was done without the browser is told like what it does. */
export const changedByHand = (note: HTMLElement) =>
  note.dispatchEvent(new InputEvent('input', { bubbles: true }));

/** The item whose box, which is before its text, was clicked. */
function boxAt({ target, clientX }: MouseEvent): HTMLElement | null {
  const item = (target as Element).closest<HTMLElement>('[data-check]');
  return item && target === item && clientX < item.getBoundingClientRect().left ? item : null;
}

/** The note as it is read, and written in the same place. */
export function NoteEditor({
  ref,
  label,
  value,
  readOnly = false,
  rich = false,
  placeholder,
  className,
  invalid = false,
  describedBy,
  onChange,
}: {
  ref: RefObject<HTMLDivElement | null>;
  label: string;
  /** Markdown. */
  value: string;
  readOnly?: boolean;
  /** Also links, code, strikethrough, check boxes, quotes and rules. */
  rich?: boolean;
  placeholder?: string | undefined;
  className?: string | undefined;
  invalid?: boolean;
  describedBy?: string | undefined;
  onChange: (value: string) => void;
}) {
  /** What the elements on the screen say: only another text draws them again. */
  const shown = useRef<string | null>(null);
  const history = useRef<NoteHistory>(null);
  const edge = useRef<Edge>(null);

  const clean = (note: HTMLElement) => {
    tidy(note);
    if (rich) tidyRules(note);
  };

  const draw = (text: string) => {
    shown.current = text;
    ref.current!.replaceChildren(...noteNodes(text, rich));
    clean(ref.current!);
  };
  const drawValue = useEffectEvent(() => {
    if (value === shown.current) return;
    draw(value);
    history.current = new NoteHistory(value);
  });
  useLayoutEffect(() => drawValue(), [value]);

  const changed = (note: HTMLElement, kind?: string) => {
    shown.current = noteMarkdown(note, rich);
    history.current?.add(shown.current, readSelection(note), kind);
    onChange(shown.current);
  };
  const go = (step: -1 | 1) => {
    const state = history.current?.move(step);
    const note = ref.current;
    if (!state || !note) return;
    draw(state.text);
    if (state.selected) select(note, state.selected.anchor, state.selected.focus);
    revealCaret(note);
    onChange(state.text);
  };

  /** The text that enters at the end of code or of a link goes after it. */
  const entered = (note: HTMLElement, text: string) => {
    if (edge.current) leaveEdge(edge.current);
    edge.current = null;
    formatWritten(note, text);
  };

  const beforeInput = useEffectEvent((event: InputEvent) => {
    const note = ref.current!;
    if (rich && !event.isComposing && event.inputType === 'insertText') edge.current = edgeOf(note);
    if (!event.cancelable) return;
    if (event.inputType.startsWith('history')) {
      event.preventDefault();
      go(event.inputType === 'historyUndo' ? -1 : 1);
    } else if (takeOver(note, event)) {
      event.preventDefault();
      changedByHand(note);
    }
  });
  useEffect(() => {
    // React gives this name to another event.
    const note = ref.current;
    const before = (event: InputEvent) => beforeInput(event);
    const moved = () => {
      if (note?.contains(document.activeElement)) history.current?.mark(readSelection(note));
    };
    note?.addEventListener('beforeinput', before);
    document.addEventListener('selectionchange', moved);
    return () => {
      note?.removeEventListener('beforeinput', before);
      document.removeEventListener('selectionchange', moved);
    };
  }, [ref]);

  return (
    <div
      ref={ref}
      role="textbox"
      aria-multiline="true"
      aria-label={label}
      aria-readonly={readOnly}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      data-rich={rich ? '' : undefined}
      data-placeholder={value ? undefined : placeholder}
      tabIndex={0}
      contentEditable={!readOnly}
      suppressContentEditableWarning
      spellCheck
      className={className}
      onFocus={() => document.execCommand('styleWithCSS', false, 'false')}
      onInput={({ currentTarget: note, nativeEvent }) => {
        const { inputType = '', data, isComposing } = nativeEvent;
        // The elements stay as they are while an accent or a word is being composed.
        if (!isComposing) {
          clean(note);
          if (inputType === 'insertText' && data) entered(note, data);
        }
        changed(note, /^(?:insert(?:Composition)?Text|delete)/.exec(inputType)?.[0]);
        revealCaret(note);
      }}
      onCompositionStart={({ currentTarget: note }) => {
        if (severalLines(note)) eraseSelection(note);
        if (rich) edge.current = edgeOf(note);
      }}
      onCompositionEnd={({ currentTarget: note, data }) => {
        clean(note);
        entered(note, data);
        changed(note, 'insertText');
      }}
      onKeyDown={(event) => {
        const { currentTarget: note, key, shiftKey } = event;
        if (readOnly || event.altKey || event.nativeEvent.isComposing) return;
        if (event.ctrlKey || event.metaKey) {
          const letter = key.toLowerCase();
          const at = rich && key === 'Enter' ? readSelection(note)?.focus.line : undefined;
          const item = at === undefined ? undefined : linesOf(note)[at];
          if (item?.dataset.check) {
            event.preventDefault();
            switchCheck(item);
            changedByHand(note);
          }
          if (letter !== 'z' && letter !== 'y') return;
          event.preventDefault();
          go(letter === 'z' && !shiftKey ? -1 : 1);
        } else if (key === 'Tab' && indentLines(note, shiftKey)) {
          event.preventDefault();
          changedByHand(note);
        }
      }}
      onMouseDown={(event) => {
        if (!readOnly && boxAt(event)) event.preventDefault();
      }}
      onClick={(event) => {
        const box = readOnly ? null : boxAt(event);
        if (box) {
          switchCheck(box);
          changedByHand(event.currentTarget);
        }
        // Inside of a text being written, a click only puts the caret in the link.
        const link = (event.target as Element).closest('a');
        if (link && !readOnly && (event.ctrlKey || event.metaKey))
          window.open(link.href, '_blank', 'noopener,noreferrer');
      }}
      onCopy={(event) => {
        if (copySelection(event.currentTarget, event.clipboardData)) event.preventDefault();
      }}
      onCut={(event) => {
        if (!copySelection(event.currentTarget, event.clipboardData)) return;
        event.preventDefault();
        if (readOnly) return;
        eraseSelection(event.currentTarget);
        changedByHand(event.currentTarget);
      }}
      onPaste={(event) => {
        event.preventDefault();
        const text =
          markdownFromHtml(event.clipboardData.getData('text/html'), rich) ??
          event.clipboardData.getData('text/plain');
        if (readOnly || !text) return;
        pasteMarkdown(event.currentTarget, text);
        changedByHand(event.currentTarget);
      }}
      onDragStart={(event) => event.preventDefault()}
      onDrop={(event) => event.preventDefault()}
    />
  );
}
