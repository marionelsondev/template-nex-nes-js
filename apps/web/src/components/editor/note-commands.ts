import { noteNodes, selectedMarkdown } from '@/lib/markdown-note';
import { continuesBlock } from '@/lib/note-reader';
import {
  become,
  endOf,
  eraseSelection,
  indent,
  inOrder,
  insertBlocks,
  insertInline,
  isEmpty,
  isItem,
  isQuote,
  isRule,
  isTitle,
  join,
  linesOf,
  outdent,
  outerItems,
  readSelection,
  removeLine,
  select,
  selectedLines,
  setList,
  setTitle,
  split,
  standsAlone,
  textBefore,
  type ListTag,
  type Place,
} from './note-dom';
import { isRich, linkWritten, makeRule, setCheck } from './note-rich';

export type NoteCommand =
  | 'bold'
  | 'italic'
  | 'h1'
  | 'h2'
  | 'h3'
  | ListTag
  // Only where the text is rich.
  | 'strike'
  | 'p'
  | 'check'
  | 'blockquote'
  | 'rule';

/** The caret, when nothing is selected. */
function caretOf(root: HTMLElement): Place | null {
  const selected = readSelection(root);
  if (!selected) return null;
  const { anchor, focus } = selected;
  return anchor.line === focus.line && anchor.at === focus.at ? focus : null;
}

export const severalLines = (root: HTMLElement) => {
  const selected = readSelection(root);
  return !!selected && selected.anchor.line !== selected.focus.line;
};

export function noteMarks(root: HTMLElement): ReadonlySet<NoteCommand> {
  const marks = new Set<NoteCommand>();
  const selected = readSelection(root);
  const line = selected && linesOf(root)[inOrder(selected)[0].line];
  if (!line) return marks;
  if (isTitle(line)) marks.add(line.localName as NoteCommand);
  // A title is always bold.
  else if (document.queryCommandState('bold')) marks.add('bold');
  if (document.queryCommandState('italic')) marks.add('italic');
  if (isItem(line))
    marks.add(line.dataset.check ? 'check' : (line.parentElement!.localName as ListTag));
  if (isRich(root)) {
    if (document.queryCommandState('strikeThrough')) marks.add('strike');
    if (isQuote(line) || line.localName === 'p') marks.add(line.localName as 'blockquote' | 'p');
  }
  return marks;
}

/** Changes the lines and leaves selected what was. */
function changeLines(root: HTMLElement, change: (lines: HTMLElement[]) => void): boolean {
  const selected = readSelection(root);
  if (!selected) return false;
  change(selectedLines(root, selected).filter((line) => !isRule(line)));
  select(root, selected.anchor, selected.focus);
  return true;
}

export function runNoteCommand(root: HTMLElement, command: NoteCommand): void {
  if (!readSelection(root)) select(root, { line: 0, at: 0 });
  switch (command) {
    case 'bold':
    case 'italic':
      // The only one that also counts for what will be typed.
      document.execCommand(command);
      break;
    case 'strike':
      document.execCommand('strikeThrough');
      break;
    case 'check':
      changeLines(root, setCheck);
      break;
    case 'rule':
      makeRule(root);
      break;
    case 'ul':
    case 'ol':
      changeLines(root, (lines) => {
        const boxes = lines.filter((line) => line.dataset.check);
        for (const line of boxes) delete line.dataset.check;
        if (boxes.length === 0 || command === 'ol') setList(lines, command);
      });
      break;
    default:
      changeLines(root, (lines) => setTitle(lines, command));
  }
}

const STARTS: Readonly<Record<string, NoteCommand>> = {
  '#': 'h1',
  '##': 'h2',
  '###': 'h3',
  '-': 'ul',
  '*': 'ul',
  '+': 'ul',
  '1.': 'ol',
  '1)': 'ol',
};
const RICH_STARTS: Readonly<Record<string, NoteCommand>> = {
  '[]': 'check',
  '[ ]': 'check',
  '>': 'blockquote',
  '---': 'rule',
};

/** `# `, `- ` or `1. ` just written at the beginning of a line become a title or a list. */
function formatStart(root: HTMLElement, caret: Place): void {
  const line = linesOf(root)[caret.line];
  const start = textBefore(root, caret).replace(/[ \u00a0]$/, '');
  const command = STARTS[start] ?? (isRich(root) ? RICH_STARTS[start] : undefined);
  if (!command || (line?.localName !== 'p' && !(command === 'check' && line && isItem(line))))
    return;
  select(root, { ...caret, at: 0 }, caret);
  eraseSelection(root);
  runNoteCommand(root, command);
}

const MARKS = [
  { found: /(?<![*\\])(\*{1,2})(?![\s*])([^*]*[^\s*\\])\1$/, rich: false },
  { found: /(?<![~\\])(~~)(?![\s~])([^~]*[^\s~\\])~~$/, rich: true },
  { found: /(?<![`\\])(`)([^`]+)`$/, rich: true },
];
const MARKED: Readonly<Record<string, [tag: string, command?: string]>> = {
  '**': ['strong', 'bold'],
  '*': ['em', 'italic'],
  '~~': ['s', 'strikeThrough'],
  '`': ['code'],
};

/** The second mark of `**bold**` or `*italic*` was just written. */
function formatMarks(root: HTMLElement, caret: Place): void {
  const { anchorNode: node, anchorOffset } = window.getSelection()!;
  if (!(node instanceof Text)) return;
  const before = node.data.slice(0, anchorOffset);
  const rich = isRich(root);
  const found = MARKS.filter((mark) => rich || !mark.rich)
    .map((mark) => mark.found.exec(before))
    .find(Boolean);
  const code = !before.endsWith('`') && (before.split('`').length - 1) % 2 === 1;
  if (!found || code || node.parentElement?.closest('code')) return;
  if (continuesBlock(textBefore(root, caret))) return;
  const [all, mark, text = ''] = found;
  const [tag, command] = MARKED[mark!]!;
  const element = document.createElement(tag);
  element.append(text);
  const start = { line: caret.line, at: caret.at - all.length };
  select(root, start, caret);
  eraseSelection(root);
  insertInline(root, start, [element]);
  // What comes next is outside of the marks.
  if (command && document.queryCommandState(command)) document.execCommand(command);
}

/** Markdown becomes format as it is written. `written`: what has just entered the text. */
export function formatWritten(root: HTMLElement, written: string): void {
  if (!/[ \u00a0*~`]$/.test(written)) return;
  const caret = caretOf(root);
  if (!caret) return;
  if (/[*~`]$/.test(written)) formatMarks(root, caret);
  else {
    formatStart(root, caret);
    if (isRich(root)) linkWritten(root);
  }
}

function enter(root: HTMLElement): void {
  const caret = eraseSelection(root);
  if (!caret) return;
  if (isRich(root)) linkWritten(root);
  const line = linesOf(root)[caret.line]!;
  const before = textBefore(root, caret);
  if (isQuote(line)) {
    // An empty line at the end leaves the quote.
    if (before !== '' && !before.endsWith('\n')) {
      insertInline(root, caret, [document.createElement('br')]);
      return;
    }
    if (isEmpty(line)) become(line, 'p');
    else {
      become(split(root, caret), 'p');
      select(root, { line: caret.line + 1, at: 0 });
      return;
    }
    select(root, caret);
  } else if (line.localName === 'p' && continuesBlock(before)) {
    insertInline(root, caret, [document.createElement('br')]);
  } else if (isItem(line) && isEmpty(line)) {
    outdent(line);
    select(root, caret);
  } else if (isTitle(line) && before === '' && !isEmpty(line)) {
    // The new line above is of text, not another title.
    const above = document.createElement('p');
    above.append(document.createElement('br'));
    line.before(above);
    select(root, { line: caret.line + 1, at: 0 });
  } else {
    split(root, caret);
    select(root, { line: caret.line + 1, at: 0 });
  }
}

/** At the edge of a line, erasing changes what it is or joins it to its neighbor. */
function eraseAtEdge(root: HTMLElement, forward: boolean): boolean {
  const caret = caretOf(root);
  if (!caret) return false;
  const lines = linesOf(root);
  const line = lines[caret.line]!;
  if (forward ? caret.at < endOf(line) : caret.at > 0) return false;
  if (!forward && isItem(line)) outdent(line);
  else if (!forward && (isTitle(line) || isQuote(line))) setTitle([line], 'p');
  else {
    const [above, below] = forward ? [line, lines[caret.line + 1]] : [lines[caret.line - 1], line];
    if (!above || !below) return true;
    const at = endOf(above);
    const rule = [above, below].find(isRule);
    if (rule) {
      removeLine(rule);
      select(root, { line: caret.line - (forward ? 0 : 1), at: caret.at });
      return true;
    }
    // An empty line only leaves, and the other stays what it is.
    if (above.localName === 'p' && isEmpty(above)) removeLine(above);
    else join(above, below);
    select(root, { line: forward ? caret.line : caret.line - 1, at });
    return true;
  }
  select(root, caret);
  return true;
}

/**
 * What the browser is about to do, done here when it goes beyond the text of one line. True: it is
 * done, and the browser must not do it.
 */
export function takeOver(root: HTMLElement, { inputType, data }: InputEvent): boolean {
  const title = [...noteMarks(root)].some((mark) => /^h\d$/.test(mark));
  if (inputType === 'insertParagraph' || (inputType === 'insertLineBreak' && title)) {
    enter(root);
    return true;
  }
  if (/^format/.test(inputType)) {
    // Underline, colors and alignment do not exist in the file.
    if (inputType === 'formatStrikeThrough') return !isRich(root);
    return inputType !== 'formatItalic' && (inputType !== 'formatBold' || title);
  }
  if (/^delete/.test(inputType)) {
    if (!severalLines(root)) return eraseAtEdge(root, inputType.endsWith('Forward'));
    eraseSelection(root);
    return true;
  }
  if (!severalLines(root)) return false;
  const caret = eraseSelection(root);
  if (inputType !== 'insertText' || !caret || !data) return false;
  insertInline(root, caret, [document.createTextNode(data)]);
  return true;
}

/** Tab in a list. True: the key was used. */
export function indentLines(root: HTMLElement, out: boolean): boolean {
  const selected = readSelection(root);
  if (!selected || !selectedLines(root, selected).some(isItem)) return false;
  return changeLines(root, (lines) => {
    for (const item of outerItems(lines))
      if (!out) indent(item);
      else if (item.parentElement!.parentElement!.localName === 'li') outdent(item);
  });
}

/** Markdown from outside enters with its format. Inside code or a comment, it is only text. */
export function pasteMarkdown(root: HTMLElement, source: string): void {
  const caret = eraseSelection(root);
  if (!caret) return;
  const text = source
    .replace(/\r\n?/g, '\n')
    .replace(/^\n+|\n+$/g, '')
    // The dot of a list in Word and in e-mails.
    .replace(/^([ \t]*)[•·\u25AA◦][ \t]+/gm, '$1- ');
  const nodes = text.trim() ? noteNodes(`${text}\n`, isRich(root)) : [];
  const [first] = nodes;
  const line = linesOf(root)[caret.line]!;
  if (!first || (line.localName === 'p' && continuesBlock(textBefore(root, caret))))
    insertInline(
      root,
      caret,
      text
        .split('\n')
        .flatMap((part, index) => [
          ...(index > 0 ? [document.createElement('br')] : []),
          document.createTextNode(part),
        ]),
    );
  else if (nodes.length === 1 && first.localName === 'p' && !standsAlone(first))
    insertInline(root, caret, [...first.childNodes]);
  else insertBlocks(root, caret, nodes);
}

/** What is copied is Markdown, also with its format for whoever pastes in an e-mail. */
export function copySelection(root: HTMLElement, clipboard: DataTransfer): boolean {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !readSelection(root)) return false;
  const { text, html } = selectedMarkdown(selection.getRangeAt(0), isRich(root));
  clipboard.setData('text/plain', text);
  clipboard.setData('text/html', `<div data-note>${html}</div>`);
  return true;
}
