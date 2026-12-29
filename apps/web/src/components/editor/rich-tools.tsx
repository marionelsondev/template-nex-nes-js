'use client';

import { matches } from '@/lib/matches';
import {
  Bold,
  ChevronDown,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link,
  List,
  ListChecks,
  ListOrdered,
  Pilcrow,
  Strikethrough,
  type LucideIcon,
} from 'lucide-react';
import { Popover } from 'radix-ui';
import { useEffect, useEffectEvent, useId, useRef, useState, type RefObject } from 'react';
import { cn } from '@/lib/utils';
import { noteMarks, runNoteCommand, type NoteCommand } from './note-commands';
import {
  eraseSelection,
  isEmpty,
  linesOf,
  readSelection,
  select,
  textBefore,
  type Selected,
} from './note-dom';
import { LinkField, toolButton } from './link-field';
import { changedByHand, NoteToolbar } from './note-editor';
import { selectedLink, setLink } from './note-rich';

interface Style {
  command: NoteCommand;
  icon: LucideIcon;
  label: string;
}
const styles: Style[] = [
  { command: 'h1', icon: Heading1, label: 'Título 1' },
  { command: 'h2', icon: Heading2, label: 'Título 2' },
  { command: 'h3', icon: Heading3, label: 'Título 3' },
  { command: 'p', icon: Pilcrow, label: 'Parágrafo' },
  { command: 'ul', icon: List, label: 'Lista' },
  { command: 'ol', icon: ListOrdered, label: 'Lista numerada' },
  { command: 'check', icon: ListChecks, label: 'Caixa de marcar' },
];
const formats: Style[] = [
  { command: 'bold', icon: Bold, label: 'Negrito' },
  { command: 'italic', icon: Italic, label: 'Itálico' },
  { command: 'strike', icon: Strikethrough, label: 'Riscado' },
];

/** `slash`: the menu of a line that starts with "/". `styles`: the same menu, over the selection. */
type Tool =
  | { kind: 'slash'; line: number; options: Style[] }
  | { kind: 'bar' | 'styles'; marks: ReadonlySet<NoteCommand>; link: boolean }
  | { kind: 'link'; selected: Selected; href: string };

/**
 * The bar over what is selected, and the menu of "/". The selection stays in the text. With
 * `fixed`, a strip under the text has the formatting, in the place of the bar.
 */
export function RichTools({
  note,
  fixed,
}: {
  note: RefObject<HTMLDivElement | null>;
  fixed: boolean;
}) {
  const [tool, setTool] = useState<Tool | null>(null);
  const [index, setIndex] = useState(0);
  /** The text whose tool was put away with Esc: it does not come back by itself. */
  const closed = useRef('');
  const pressing = useRef(false);
  /** Its address is being written: the text is not in focus, and that is right. */
  const linking = useRef(false);
  const menuId = useId();
  const options = tool?.kind === 'slash' ? tool.options : tool?.kind === 'styles' ? styles : [];
  const active = Math.min(index, options.length - 1);
  const anchor = useRef({
    getBoundingClientRect: () => {
      const root = note.current;
      const selection = window.getSelection();
      const selected = root && readSelection(root);
      if (!root || !selected || !selection?.rangeCount) return shown.current;
      const range = selection.getRangeAt(0);
      const line = linesOf(root)[selected.focus.line]!.getBoundingClientRect();
      const box = range.getBoundingClientRect();
      const collapsed = selection.isCollapsed;
      shown.current = collapsed ? new DOMRect(line.left, line.top, 0, line.height) : box;
      return shown.current;
    },
  });
  /** While the address is being written, nothing is selected in the text. */
  const shown = useRef(new DOMRect());

  const read = useEffectEvent(() => {
    const root = note.current;
    if (!root || linking.current) return;
    const inside = document.activeElement === root;
    const selected = inside ? readSelection(root) : null;
    const close = () => setTool((now) => now && null);
    if (!selected) return close();
    const { anchor: from, focus } = selected;
    if (from.line === focus.line && from.at === focus.at) {
      const line = linesOf(root)[focus.line]!;
      const typed = line.localName === 'p' ? /^\/([^/]*)$/.exec(textBefore(root, focus)) : null;
      if (!typed) closed.current = '';
      const found = typed ? styles.filter(({ label }) => matches(label, typed[1]!)) : [];
      if (found.length === 0 || closed.current) return close();
      if (tool?.kind !== 'slash' || tool.options.length !== found.length) setIndex(0);
      setTool({ kind: 'slash', line: focus.line, options: found });
      return;
    }
    if (fixed) return close();
    const here = `${from.line}.${from.at}-${focus.line}.${focus.at}`;
    if (pressing.current || closed.current === here) return close();
    closed.current = '';
    const next = { marks: noteMarks(root), link: selectedLink(root) !== null };
    setTool((now) => ({ kind: now?.kind === 'styles' ? 'styles' : 'bar', ...next }));
  });

  const back = (selected?: Selected) => {
    const root = note.current!;
    root.focus({ preventScroll: true });
    if (selected) select(root, selected.anchor, selected.focus);
  };
  function dismiss() {
    const root = note.current;
    if (!root || !tool) return;
    linking.current = false;
    if (tool.kind === 'link') back(tool.selected);
    const now = readSelection(root);
    if (now)
      closed.current = `${now.anchor.line}.${now.anchor.at}-${now.focus.line}.${now.focus.at}`;
    setTool(null);
  }
  function run(command: NoteCommand) {
    const root = note.current!;
    back();
    if (tool?.kind === 'slash') {
      const { focus } = readSelection(root)!;
      select(root, { line: focus.line, at: 0 }, focus);
      eraseSelection(root);
      // An empty line is already a paragraph.
      if (command !== 'p' || !isEmpty(linesOf(root)[focus.line]!)) runNoteCommand(root, command);
    } else if (!noteMarks(root).has(command) || !styles.some((style) => style.command === command))
      runNoteCommand(root, command);
    setTool(null);
    changedByHand(root);
  }
  function askLink() {
    const selected = note.current && readSelection(note.current);
    if (!selected) return;
    anchor.current.getBoundingClientRect();
    linking.current = true;
    setTool({ kind: 'link', selected, href: selectedLink(note.current!)?.href ?? '' });
  }
  function link(href: string | null) {
    if (tool?.kind !== 'link') return;
    linking.current = false;
    back(tool.selected);
    setLink(note.current!, href);
    setTool(null);
    changedByHand(note.current!);
  }

  const keys = useEffectEvent((event: KeyboardEvent) => {
    if (event.isComposing) return;
    const { key } = event;
    if ((event.ctrlKey || event.metaKey) && !event.altKey && key.toLowerCase() === 'k') {
      event.preventDefault();
      event.stopPropagation();
      askLink();
      return;
    }
    if (options.length === 0) return;
    if (key === 'ArrowDown' || key === 'ArrowUp')
      setIndex((active + (key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
    else if (key === 'Enter' || key === 'Tab') run(options[active]!.command);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });

  useEffect(() => {
    const root = note.current!;
    const change = () => read();
    const press = () => {
      pressing.current = true;
    };
    const release = () => {
      if (!pressing.current) return;
      pressing.current = false;
      // The browser changes the selection after this event.
      window.setTimeout(change);
    };
    const key = (event: KeyboardEvent) => keys(event);
    root.addEventListener('keydown', key);
    root.addEventListener('input', change);
    root.addEventListener('focus', change);
    root.addEventListener('blur', change);
    root.addEventListener('pointerdown', press);
    document.addEventListener('selectionchange', change);
    document.addEventListener('pointerup', release);
    document.addEventListener('pointercancel', release);
    return () => {
      root.removeEventListener('keydown', key);
      root.removeEventListener('input', change);
      root.removeEventListener('focus', change);
      root.removeEventListener('blur', change);
      root.removeEventListener('pointerdown', press);
      document.removeEventListener('selectionchange', change);
      document.removeEventListener('pointerup', release);
      document.removeEventListener('pointercancel', release);
    };
  }, [note]);

  const selecting = options.length > 0 ? `${menuId}-${active}` : null;
  useEffect(() => {
    const root = note.current;
    if (!root || !selecting) return;
    root.setAttribute('aria-controls', menuId);
    root.setAttribute('aria-activedescendant', selecting);
    return () => {
      root.removeAttribute('aria-controls');
      root.removeAttribute('aria-activedescendant');
    };
  }, [note, menuId, selecting]);

  const surface = 'border-line bg-elevated shadow-panel z-50 border text-[13px] outline-none';
  const enter = 'data-open:animate-in data-open:fade-in-0 duration-100';
  const popover = (
    <Popover.Root open={tool !== null} onOpenChange={(open) => !open && dismiss()}>
      <Popover.Anchor virtualRef={anchor} />
      <Popover.Portal>
        {tool && (
          <Popover.Content
            key={options.length > 0 ? 'menu' : tool.kind}
            aria-label="Formatação"
            side={tool.kind === 'slash' ? 'bottom' : 'top'}
            align={tool.kind === 'slash' ? 'start' : 'center'}
            sideOffset={8}
            collisionPadding={8}
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
            // The text itself says when its tools leave.
            onInteractOutside={(event) => {
              if (note.current?.contains(event.target as Node) && tool.kind !== 'link')
                event.preventDefault();
            }}
            onMouseDown={(event) => {
              if (tool.kind !== 'link') event.preventDefault();
            }}
            className={cn(surface, enter, options.length > 0 ? 'rounded-xl' : 'rounded-full')}
          >
            {options.length > 0 ? (
              <ul id={menuId} role="listbox" className="flex w-40 flex-col gap-0.5 p-1.75">
                {options.map(({ command, icon: Icon, label }, at) => (
                  <li
                    key={command}
                    id={`${menuId}-${at}`}
                    role="option"
                    aria-selected={at === active}
                    onPointerMove={() => setIndex(at)}
                    onClick={() => run(command)}
                    className="aria-selected:bg-menu-active flex h-9 cursor-pointer items-center gap-2 rounded-lg px-1.75 pointer-coarse:h-11"
                  >
                    <Icon aria-hidden="true" className="text-ink-soft size-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </li>
                ))}
              </ul>
            ) : tool.kind === 'link' ? (
              <LinkField key={tool.href} href={tool.href} onSave={link} />
            ) : tool.kind !== 'slash' ? (
              <div role="toolbar" className="flex items-center gap-1 px-1.25 py-[4.5px]">
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-label="Estilo do parágrafo"
                  onClick={() => {
                    setIndex(
                      Math.max(
                        0,
                        styles.findIndex(({ command }) => tool.marks.has(command)),
                      ),
                    );
                    setTool({ ...tool, kind: 'styles' });
                  }}
                  className="hover:bg-menu-active focus-visible:ring-ring flex h-6 items-center gap-1 rounded-full pr-1.5 pl-2.5 outline-none focus-visible:ring-2 pointer-coarse:h-10"
                >
                  {styles.find(({ command }) => tool.marks.has(command))?.label ?? 'Citação'}
                  <ChevronDown aria-hidden="true" className="text-ink-tertiary size-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Link"
                  title="Link (Ctrl+K)"
                  aria-pressed={tool.link}
                  onClick={askLink}
                  className={toolButton}
                >
                  <Link aria-hidden="true" />
                </button>
                {formats.map(({ command, icon: Icon, label }) => (
                  <button
                    key={command}
                    type="button"
                    aria-label={label}
                    title={label}
                    aria-pressed={tool.marks.has(command)}
                    // A title is already bold.
                    disabled={
                      command === 'bold' &&
                      ['h1', 'h2', 'h3'].some((title) => tool.marks.has(title as NoteCommand))
                    }
                    onClick={() => run(command)}
                    className={toolButton}
                  >
                    <Icon aria-hidden="true" />
                  </button>
                ))}
              </div>
            ) : null}
          </Popover.Content>
        )}
      </Popover.Portal>
    </Popover.Root>
  );
  if (!fixed) return popover;
  return (
    <>
      <div className="border-line contain-inline-size mt-2 overflow-x-auto border-t [scrollbar-width:none]">
        <NoteToolbar note={note} onLink={askLink} />
      </div>
      {popover}
    </>
  );
}
