import {
  endOfRaw,
  isBlank,
  readNote,
  readPieces,
  RULE,
  type NoteBlock,
  type NoteList,
  type Piece,
} from './note-reader';

/**
 * A note in Markdown as elements the person edits, and those elements as Markdown again. The
 * elements are made one by one: the text never becomes HTML. What was not touched goes back exactly
 * as it was. `rich`: see the reader.
 */

/** Where a block, or an item of a list, came from. */
interface Origin {
  /** What the element said then: while it says the same, `source` is what goes back. */
  text: string;
  source: string;
  previous: Node | null;
  /** The line break and the blank lines after `previous`. */
  before: string;
  marker?: string;
}

const origins = new WeakMap<Node, Origin>();
/** How the text ended, for its last block. */
const endings = new WeakMap<Node, string>();

/** A link always opens in another tab, and says nothing of where it came from. */
export function linkElement(href: string): HTMLAnchorElement {
  const link = document.createElement('a');
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

const inlineNodes = (pieces: readonly Piece[]): Node[] =>
  pieces.map((piece) => {
    if (typeof piece === 'string') return document.createTextNode(piece);
    // `s` is the one the command of the browser knows how to take away.
    const element =
      piece.type === 'link'
        ? linkElement(piece.href)
        : document.createElement(piece.type === 'del' ? 's' : piece.type);
    element.append(...inlineNodes(piece.children));
    return element;
  });

function lineOf(tag: string, lines: readonly Piece[][]): HTMLElement {
  const element = document.createElement(tag);
  lines.forEach((line, index) => {
    if (index > 0) element.append(document.createElement('br'));
    element.append(...inlineNodes(line));
  });
  // An empty line has no height without it.
  if (!lines.at(-1)?.some((piece) => piece !== '')) element.append(document.createElement('br'));
  return element;
}

function listNode({ tag, start, items }: NoteList, rich: boolean): HTMLElement {
  const list = document.createElement(tag);
  if (start !== 1) list.setAttribute('start', String(start));
  items.forEach((item, index) => {
    const element = lineOf('li', item.lines);
    if (item.check) element.dataset.check = item.check;
    element.append(...item.inner.map((inner) => listNode(inner, rich)));
    const { source, before, marker } = item;
    const origin: Origin = { text: '', source, before, marker, previous: list.lastChild };
    list.append(element);
    origins.set(element, origin);
    origin.text = itemText(element, start + index, rich);
  });
  return list;
}

function blockNode(block: NoteBlock, rich: boolean): HTMLElement {
  if ('items' in block) return listNode(block, rich);
  // A rule is a line that nobody writes in.
  const element = lineOf(block.tag === 'hr' ? 'p' : block.tag, block.lines);
  if (block.tag === 'hr') markRule(element);
  if (block.code) element.dataset.code = '';
  return element;
}

export function markRule(line: HTMLElement): void {
  line.textContent = '---';
  line.dataset.rule = '';
  line.setAttribute('contenteditable', 'false');
}

/** What the person edits. */
export function noteNodes(source: string, rich = false): HTMLElement[] {
  const { blocks, ending } = readNote(source, rich);
  const nodes: HTMLElement[] = [];
  for (const block of blocks) {
    const node = blockNode(block, rich);
    origins.set(node, {
      text: blockEntries(node, rich)[0]!.text,
      source: block.source,
      previous: nodes.at(-1) ?? null,
      before: block.before,
    });
    nodes.push(node);
  }
  if (nodes.length > 0) endings.set(nodes.at(-1)!, ending);
  return nodes;
}

const BLOCKS = 'h1, h2, h3, h4, h5, h6, p, div, ul, ol, blockquote, pre';
export const isList = (node: Node): node is HTMLUListElement | HTMLOListElement =>
  /^[UO]L$/.test(node.nodeName);
const isBlock = (node: Node): node is HTMLElement =>
  node instanceof Element && node.matches(BLOCKS);

/** Side by side, two bold pieces are one: the browser splits them as the person writes. */
function joined(pieces: readonly Piece[]): Piece[] {
  const result: Piece[] = [];
  for (const piece of pieces) {
    const last = result.at(-1);
    if (typeof piece === 'string') {
      if (typeof last === 'string') result[result.length - 1] = last + piece;
      else result.push(piece);
    } else if (
      typeof last === 'object' &&
      last.type === piece.type &&
      (piece.type !== 'link' || (last as typeof piece).href === piece.href)
    )
      result[result.length - 1] = {
        ...last,
        children: joined([...last.children, ...piece.children]),
      };
    else result.push(piece);
  }
  return result;
}

const PLAIN = { B: 'strong', STRONG: 'strong', I: 'em', EM: 'em' } as const;
const RICH = { ...PLAIN, S: 'del', STRIKE: 'del', DEL: 'del', CODE: 'code', A: 'link' } as const;

function piecesOf(nodes: Iterable<Node>, rich: boolean, inside: readonly string[] = []): Piece[] {
  const pieces = [...nodes].flatMap((node): Piece[] => {
    if (node instanceof Text) return [node.data];
    if (node.nodeName === 'BR') return ['\n'];
    const type = (rich ? RICH : PLAIN)[node.nodeName as keyof typeof PLAIN] as
      Exclude<Piece, string>['type'] | undefined;
    if (type === 'code') return [{ type, children: [node.textContent ?? ''] }];
    if (type && !inside.includes(type)) {
      const children = piecesOf(node.childNodes, rich, [...inside, type]);
      if (type !== 'link') return [{ type, children }];
      const href = (node as Element).getAttribute('href');
      return href ? [{ type, href, children }] : children;
    }
    const children = piecesOf(node.childNodes, rich, inside);
    return isBlock(node) ? [...children, '\n'] : children;
  });
  return joined(pieces);
}

/** The pieces of each line, with the format repeated in all of them. */
function splitLines(pieces: readonly Piece[]): Piece[][] {
  const lines: Piece[][] = [[]];
  for (const piece of pieces) {
    const parts =
      typeof piece === 'string'
        ? piece.split('\n').map((text) => (text ? [text] : []))
        : splitLines(piece.children).map((children) =>
            children.length > 0 ? [{ ...piece, children }] : [],
          );
    parts.forEach((part, index) => {
      if (index > 0) lines.push([]);
      lines.at(-1)!.push(...part);
    });
  }
  return lines;
}

interface Style {
  /** A backslash before what would be read as format. */
  escape: boolean;
  /** `_` in place of `*`, when one mark touches another. */
  under: boolean;
  /** `<https://...>`, when the text goes on right after the address. */
  angle: boolean;
}
const STYLES = [false, true].flatMap((escape) =>
  [false, true].flatMap((under) => [false, true].map((angle) => ({ escape, under, angle }))),
);

const plainText = (pieces: readonly Piece[]): string =>
  pieces.map((piece) => (typeof piece === 'string' ? piece : plainText(piece.children))).join('');

/** Marks only touch what is not a space. */
const marked = (text: string, mark: string) =>
  text.replace(/^(\s*)(\S.*?)(\s*)$/, `$1${mark}$2${mark}$3`);

function written(pieces: readonly Piece[], style: Style): string {
  return pieces
    .map((piece) => {
      if (typeof piece === 'string')
        return style.escape ? piece.replace(/[\\*_`~[\]<]/g, '\\$&') : piece;
      if (piece.type === 'code') {
        const code = plainText(piece.children);
        const runs = code.match(/`+/g) ?? [];
        const mark = '`'.repeat(Math.max(0, ...runs.map((run) => run.length)) + 1);
        return /^`|`$|^ .* $/.test(code) ? `${mark} ${code} ${mark}` : code && mark + code + mark;
      }
      const text = written(piece.children, style);
      if (piece.type === 'link') {
        if (plainText(piece.children) !== piece.href) return text && `[${text}](${piece.href})`;
        return style.angle ? `<${piece.href}>` : piece.href;
      }
      return marked(text, { strong: '**', em: style.under ? '_' : '*', del: '~~' }[piece.type]);
    })
    .join('');
}

/** Each character that is seen, with its format and, after a zero, the address it is of. */
function seen(pieces: readonly Piece[], marks: readonly string[] = [], address = ''): string[] {
  return pieces.flatMap((piece) => {
    if (typeof piece === 'string') {
      const format = [...marks].sort().join(' ');
      return [...piece].map((char) => (/\s/.test(char) ? ' ' : char + format + address));
    }
    if (piece.type !== 'link') return seen(piece.children, [...marks, piece.type], address);
    return plainText(piece.children) === piece.href
      ? seen(piece.children, marks, `\0${piece.href}`)
      : seen(piece.children, [...marks, piece.href]);
  });
}

/** An address that is not a link yet will be one when it is read. */
const sameSeen = (read: readonly string[], shown: readonly string[]) =>
  read.length === shown.length &&
  read.every((char, index) => char === shown[index] || char.split('\0')[0] === shown[index]);

/** The first way of writing the line that is read as what is on the screen. */
function lineText(pieces: readonly Piece[]): string {
  if (pieces.every((piece) => typeof piece === 'string' && !/[\\*_`~[<]/.test(piece)))
    return plainText(pieces);
  const shown = seen(pieces);
  const ways = STYLES.map((style) => written(pieces, style));
  return ways.find((way) => sameSeen(seen(readPieces(way, true)), shown)) ?? ways.at(-1)!;
}

const STARTS = [
  /^(\s*)(?=#{1,6}(?:\s|$)|[-*+•](?:\s|$)|>|`{3}|~{3}|<!--|([-*_])(?:\s*\2){2,}\s*$)/,
  /^(\s*\d{1,9})(?=[.)](?:\s|$))/,
];
/** Text that would be read as the beginning of a title, a list, a quote or code. */
const asText = (line: string) => STARTS.reduce((text, start) => text.replace(start, '$1\\'), line);

/** Without the line break the browser keeps at the end of an empty line. */
export function textOf(nodes: Iterable<Node>, rich = false): string {
  const lines = splitLines(piecesOf(nodes, rich));
  const text = rich
    ? lines.map(lineText)
    : lines.map((line) => written(line, { escape: false, under: false, angle: false }));
  return text.join('\n').replace(/\n$/, '');
}

function itemText(item: Node, number: number, rich: boolean): string {
  const beside = () => [...(item.parentNode?.childNodes ?? [])];
  const marker =
    origins.get(item)?.marker ??
    beside()
      .map((node) => origins.get(node)?.marker)
      .find(Boolean) ??
    (item.parentNode?.nodeName === 'OL' ? '1.' : '-');
  const start = `${marker.replace('1', String(number))} `;
  const check = item instanceof HTMLElement ? item.dataset.check : undefined;
  const box = check ? `[${check === 'done' ? 'x' : ' '}] ` : '';
  const children = item instanceof Element ? [...item.childNodes] : [item];
  const [first = '', ...rest] = textOf(
    children.filter((child) => !isList(child)),
    rich,
  ).split('\n');
  // `[ ] ` that is not a box, and `- --`, that is not a rule.
  const opens = rich && !box && (/^\[[ xX]\](?: |$)/.test(first) || RULE.test(start + first));
  return [
    start + box + (opens ? `\\${first}` : first),
    ...rest
      .filter((line) => !isBlank(line))
      .map((line) => ' '.repeat(start.length) + (rich ? asText(line) : line)),
    ...children.filter(isList).map((list) => indented(listText(list, rich), start.length)),
  ].join('\n');
}

const indented = (text: string, columns: number) => text.replace(/^(?=.)/gm, ' '.repeat(columns));

function listText(list: HTMLElement, rich: boolean): string {
  let number = Number(list.getAttribute('start') ?? 1);
  let text = '';
  let previous: Node | null = null;
  for (const node of list.childNodes) {
    // A browser may put the inner list beside its item, instead of inside.
    const own = isList(node) ? indented(listText(node, rich), 2) : itemText(node, number++, rich);
    const origin = origins.get(node);
    if (previous) text += origin?.previous === previous ? origin.before : '\n';
    text += origin?.text === own ? origin.source : own;
    previous = node;
  }
  return text;
}

interface Entry {
  node: Node;
  text: string;
}

/** What a paragraph, or a quote, says in the file. */
function paragraphText(block: Node, nodes: readonly Node[], rich: boolean): string {
  if (!rich) return textOf(nodes);
  const plain = plainText(piecesOf(nodes, true)).replace(/\n$/, '');
  const lines = plain.split('\n');
  // Code, a comment or a table pasted from outside: nothing in it is format.
  if (endOfRaw(lines, 0) === lines.length || (block as HTMLElement).dataset?.lines !== undefined)
    return plain;
  const text = textOf(nodes, true).split('\n');
  return block.nodeName === 'BLOCKQUOTE'
    ? text.map((line) => `> ${line}`.trimEnd()).join('\n')
    : text.map(asText).join('\n');
}

function blockEntries(block: Node, rich: boolean): Entry[] {
  const level = /^H(\d)$/.exec(block.nodeName)?.[1];
  if (level) {
    const title = textOf(block.childNodes, rich).replace(/\n/g, ' ').trim();
    return [{ node: block, text: `${'#'.repeat(Number(level))} ${title}`.trim() }];
  }
  if (isList(block)) return [{ node: block, text: listText(block, rich) }];
  if (block instanceof HTMLElement && block.dataset.rule !== undefined)
    return [{ node: block, text: '---' }];
  const entries: Entry[] = [];
  let loose: Node[] = [];
  const close = () => {
    if (loose.length > 0) entries.push({ node: block, text: paragraphText(block, loose, rich) });
    loose = [];
  };
  for (const node of block.childNodes) {
    if (!isBlock(node)) loose.push(node);
    else {
      close();
      entries.push(...blockEntries(node, rich));
    }
  }
  close();
  return entries;
}

/** The Markdown of what is being edited. */
export function noteMarkdown(root: Node, rich = false): string {
  const entries = blockEntries(root, rich);
  if (entries.every(({ text }) => isBlank(text))) return '';
  let result = '';
  let previous: Entry | null = null;
  /** Whether `previous` is still a line, or still an empty one. */
  let steady = true;
  for (const entry of entries) {
    const { node, text } = entry;
    const origin = origins.get(node);
    const same: boolean = !!origin && isBlank(origin.text) === isBlank(text);
    if (origin && same && steady && origin.previous === (previous?.node ?? null))
      result += origin.before;
    else if (previous) result += isBlank(text) ? '\n' : '\n\n';
    result += origin?.text === text ? origin.source : text;
    previous = entry;
    steady = same;
  }
  return result + (endings.get(previous!.node) ?? '\n');
}

/** The Markdown of what is selected, and the same with its formatting for other programs. */
export function selectedMarkdown(range: Range, rich = false): { text: string; html: string } {
  const around = range.commonAncestorContainer;
  const root = document.createElement('div');
  const holder = isList(around) ? root.appendChild(around.cloneNode() as HTMLElement) : root;
  holder.append(range.cloneContents());
  // The end of a selection may be the beginning of the next block, with nothing of it.
  for (const block of root.querySelectorAll('h1, h2, h3, p, li, blockquote'))
    if (!block.firstChild) block.remove();
  return {
    text: noteMarkdown(root, rich).replace(/\n$/, '') || range.toString(),
    html: root.innerHTML,
  };
}
