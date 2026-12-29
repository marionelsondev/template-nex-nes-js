import { FENCE, parseInline, readEmphasis, readItem, startsBlock, type Inline } from './markdown';

/**
 * A note in Markdown as lines, the way it is seen and edited: titles, paragraphs and lists. Only
 * the tree, with where each block came from. Nothing of the text is ever read as HTML.
 *
 * `rich`: also links, code, strikethrough, check boxes, quotes and rules. Without it (the notes of
 * the assistant, which are files) all of that stays in the text as it was typed.
 */

/** Text with its format. A line break inside of a line is `\n`. */
export type Piece =
  | string
  | { type: 'strong' | 'em' | 'del' | 'code'; children: Piece[] }
  | { type: 'link'; href: string; children: Piece[] };

interface Source {
  /** What goes back to the text while the block is not changed. */
  source: string;
  /** The line break and the blank lines before it. */
  before: string;
}
interface NoteLine extends Source {
  tag: 'h1' | 'h2' | 'h3' | 'p' | 'blockquote' | 'hr';
  lines: Piece[][];
  /** The whole block is code between fences. */
  code?: boolean;
}
export interface NoteList extends Source {
  tag: 'ul' | 'ol';
  start: number;
  items: NoteItem[];
}
interface NoteItem extends Source {
  lines: Piece[][];
  check: 'open' | 'done' | null;
  /** The line of the text where it starts. */
  line: number;
  inner: NoteList[];
  /** `-`, `*`, `1)`: what is written beside this item uses the same. */
  marker: string;
}
export type NoteBlock = NoteLine | NoteList;

const HEADING = /^(#{1,3})(?:[ \t]+(.*))?$/;
const ANY_HEADING = /^(#{1,6})(?:[ \t]+(.*))?$/;
export const RULE = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
const QUOTE = /^ {0,3}> ?/;
const CHECK = /^\[([ xX])\](?: +|$)/;

export const isBlank = (text: string) => text.trim() === '';
const indentOf = (line: string) => line.length - line.trimStart().length;
const outdented = (line: string, columns: number) => line.slice(Math.min(indentOf(line), columns));

function nextWritten(lines: readonly string[], from: number): number {
  let index = from;
  while (index < lines.length && isBlank(lines[index]!)) index++;
  return index;
}

/** The line after a block of code or a comment that starts here. 0: none does, or it never ends. */
export function endOfRaw(lines: readonly string[], from: number): number {
  const line = lines[from]!;
  const fence = FENCE.exec(line)?.[1];
  const ends = (text: string) =>
    fence ? text.trim().startsWith(fence) && /^(`+|~+)$/.test(text.trim()) : text.includes('-->');
  if (!fence && !line.trimStart().startsWith('<!--')) return 0;
  for (let index = fence ? from + 1 : from; index < lines.length; index++)
    if (ends(lines[index]!)) return index + 1;
  return 0;
}

/** After this text, the next line is still of the same block: code, a comment, a table, a quote. */
export function continuesBlock(text: string): boolean {
  const lines = text.split('\n');
  const opens = FENCE.test(text) || text.trimStart().startsWith('<!--');
  return (opens && endOfRaw(lines, 0) === 0) || /^ {0,3}[|>]/.test(lines.at(-1)!);
}

const pieceOf = (node: Inline): Piece => {
  if (node.type === 'text') return node.text;
  if (node.type === 'break') return '\n';
  if (node.type === 'code') return { type: 'code', children: [node.text] };
  return { ...node, children: node.children.map(pieceOf) };
};
export const readPieces = (line: string, rich: boolean): Piece[] =>
  rich ? parseInline(line, false, true, 0, true).map(pieceOf) : readEmphasis(line);

/** The list that starts at the line `from`, and the first line after it. */
function readList(
  lines: readonly string[],
  from: number,
  rich: boolean,
  parent = -1,
): [NoteList, number] {
  const first = readItem(lines[from]!)!;
  const items: NoteItem[] = [];
  let item = first;
  let index = from;
  let end = from;
  for (;;) {
    const start = index++;
    const check = rich && !first.ordered ? CHECK.exec(item.text) : null;
    // What continues the item stays as its text.
    const texts = [item.text.slice(check?.[0].length ?? 0)];
    const inner: NoteList[] = [];
    let next = nextWritten(lines, index);
    let following = next < lines.length ? readItem(lines[next]!) : null;
    while (next < lines.length) {
      if (following && following.indent > item.indent + 1) {
        const [deeper, after] = readList(lines, next, rich, item.indent + 1);
        inner.push(deeper);
        index = after;
      } else if (following || next > index || inner.length > 0 || startsBlock(lines, index)) break;
      else texts.push(outdented(lines[index++]!, item.content));
      next = nextWritten(lines, index);
      following = next < lines.length ? readItem(lines[next]!) : null;
    }
    items.push({
      lines: texts.map((text) => readPieces(text, rich)),
      check: check ? (check[1] === ' ' ? 'open' : 'done') : null,
      line: start,
      inner,
      source: lines
        .slice(start, index)
        .map((line) => outdented(line, first.indent))
        .join('\n'),
      before: '\n'.repeat(start - end + 1),
      marker: /^(?:\d+[.)]|.)/.exec(lines[start]!.trimStart())![0].replace(/\d+/, '1'),
    });
    end = index;
    if (!following || following.ordered !== first.ordered || following.indent <= parent)
      return [
        { tag: first.ordered ? 'ol' : 'ul', start: first.start, items, source: '', before: '' },
        end,
      ];
    index = next;
    item = following;
  }
}

/** The blocks of a note, and how the text ends. A blank line between blocks is only distance. */
export function readNote(source: string, rich = false): { blocks: NoteBlock[]; ending: string } {
  if (!source) return { blocks: [], ending: '' };
  const raw = source.replace(/\r\n?/g, '\n').split('\n');
  const ending = raw.at(-1) === '' ? '\n' : '';
  if (ending) raw.pop();
  const lines = raw.map((line) => line.replace(/^[ \t]+/, (space) => space.replace(/\t/g, '    ')));
  const blocks: NoteBlock[] = [];
  let end = 0;
  const add = (block: Omit<NoteLine, keyof Source> | NoteList, start: number, after: number) => {
    blocks.push({
      ...block,
      source: raw.slice(start, after).join('\n'),
      before: [...(blocks.length > 0 ? [''] : []), ...raw.slice(end, start), ''].join('\n'),
    });
    end = after;
  };
  const heading = rich ? ANY_HEADING : HEADING;
  /** What does not go on with the paragraph above it. */
  const starts = (index: number) => {
    const line = lines[index]!;
    return (
      isBlank(line) ||
      heading.test(line) ||
      !!readItem(line)?.text ||
      endOfRaw(lines, index) > 0 ||
      (rich && (RULE.test(line) || QUOTE.test(line)))
    );
  };
  let index = 0;
  while (index < lines.length) {
    const start = nextWritten(lines, index);
    // Up to the end of the file, or to the one that is only distance.
    for (const last = start < lines.length ? start - 1 : start; index < last; index++)
      add({ tag: 'p', lines: [[]] }, index, index + 1);
    if (start === lines.length) break;
    const line = lines[start]!;
    const title = heading.exec(line);
    index = start + 1;
    if (title) {
      const tag = `h${Math.min(title[1]!.length, 3)}` as 'h1' | 'h2' | 'h3';
      add({ tag, lines: [readPieces(title[2] ?? '', rich)] }, start, index);
    } else if (rich && RULE.test(line)) {
      add({ tag: 'hr', lines: [['---']] }, start, index);
    } else if (rich && QUOTE.test(line)) {
      while (index < lines.length && QUOTE.test(lines[index]!)) index++;
      const quoted = raw.slice(start, index).map((text) => text.replace(QUOTE, ''));
      add({ tag: 'blockquote', lines: quoted.map((text) => readPieces(text, rich)) }, start, index);
    } else if (readItem(line)) {
      const [list, after] = readList(lines, start, rich);
      index = after;
      add(list, start, index);
    } else {
      const rawEnd = endOfRaw(lines, start);
      if (rawEnd) index = rawEnd;
      else while (index < lines.length && !starts(index)) index++;
      const texts = raw.slice(start, index);
      add(
        {
          tag: 'p',
          lines: texts.map((text) => (rawEnd ? [text] : readPieces(text, rich))),
          ...(rawEnd && FENCE.test(line) && { code: true }),
        },
        start,
        index,
      );
    }
  }
  return { blocks, ending };
}

/** Marks or clears the check box of an item. `line`: of the item, as it was read. */
export function toggleCheck(source: string, line: number): string {
  const lines = source.split('\n');
  lines[line] = lines[line]!.replace(
    /^(\s*\S+\s+\[)([ xX])\]/,
    (_all, start: string, mark: string) => `${start}${mark === ' ' ? 'x' : ' '}]`,
  );
  return lines.join('\n');
}
