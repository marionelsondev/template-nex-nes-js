import { isList, textOf } from '@/lib/markdown-note';

/**
 * The shape of the text of a note: lines (a title, a paragraph, a quote or an item of a list, which
 * may have lists inside) that change places without losing what is written in them. The browser does this
 * differently in each command, and leaves its own styles in the text.
 */

const LINES = 'h1, h2, h3, p, li, blockquote';
type Tag = 'h1' | 'h2' | 'h3' | 'p' | 'blockquote';
export type ListTag = 'ul' | 'ol';

/** A place in the text that survives the exchange of the elements: they stay in the same order. */
export interface Place {
  line: number;
  /** Characters before it. A line break counts as one. */
  at: number;
}
export interface Selected {
  anchor: Place;
  focus: Place;
}

export const linesOf = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>(LINES)];
export const isTitle = (line: Element) => /^h\d$/.test(line.localName);
export const isItem = (line: Element) => line.localName === 'li';
export const isQuote = (line: Element) => line.localName === 'blockquote';
/** Three dashes seen as a line across the text. Nobody writes in it. */
export const isRule = (line: Element) => line.hasAttribute('data-rule');

/** What is written in the line itself, without the lists inside of it. */
const contentOf = (line: Element) => [...line.childNodes].filter((node) => !isList(node));
export const isEmpty = (line: Element) => textOf(contentOf(line)) === '';
/** A table, code or a comment of several lines: other text beside it would break it. */
export const standsAlone = (line: Element) =>
  /^ {0,3}(?:[|>]|`{3}|~{3}|<!--).*\n/.test(textOf(contentOf(line)));

const sizeOf = (node: Node): number =>
  node instanceof Text
    ? node.length
    : node.nodeName === 'BR'
      ? 1
      : [...node.childNodes].reduce((total, child) => total + sizeOf(child), 0);
const lengthOf = (nodes: readonly Node[]) => nodes.reduce((total, node) => total + sizeOf(node), 0);
export const endOf = (line: Element) => {
  const content = contentOf(line);
  return lengthOf(content) - (hasPlaceholder(content) ? 1 : 0);
};

/** The line break at the end, which only gives height to an empty line. */
const hasPlaceholder = (content: readonly Node[]) => content.at(-1)?.nodeName === 'BR';

function placeOf(root: HTMLElement, node: Node, offset: number): Place | null {
  const lines = linesOf(root);
  const element = node instanceof Element ? node : node.parentElement;
  const line = element?.closest<HTMLElement>(LINES);
  if (line && root.contains(line) && line !== root) {
    const range = document.createRange();
    range.setStart(line, 0);
    range.setEnd(node, offset);
    const at = lengthOf([...range.cloneContents().childNodes]);
    return { line: lines.indexOf(line), at: Math.min(at, endOf(line)) };
  }
  // Between lines: the beginning of the next one, or the end of all.
  const next = node.childNodes[offset];
  const index = next ? lines.findIndex((item) => next.contains(item)) : lines.length - 1;
  return index < 0 ? null : { line: index, at: next ? 0 : endOf(lines[index]!) };
}

function pointOf(root: HTMLElement, { line, at }: Place): [Node, number] {
  const lines = linesOf(root);
  const element = lines[Math.min(line, lines.length - 1)] ?? root;
  let left = Math.min(at, endOf(element));
  const find = (parent: Node): [Node, number] | null => {
    for (const [index, node] of parent.childNodes.entries()) {
      if (isList(node)) continue;
      if (node instanceof Text) {
        if (left <= node.length) return [node, left];
        left -= node.length;
      } else if (node.nodeName === 'BR') {
        if (left === 0) return [parent, index];
        left -= 1;
      } else {
        const found = find(node);
        if (found) return found;
      }
    }
    return null;
  };
  return find(element) ?? [element, contentOf(element).length];
}

export function readSelection(root: HTMLElement): Selected | null {
  const selection = window.getSelection();
  const { anchorNode, focusNode, anchorOffset, focusOffset } = selection ?? {};
  if (!anchorNode || !focusNode || !root.contains(anchorNode) || !root.contains(focusNode))
    return null;
  const anchor = placeOf(root, anchorNode, anchorOffset!);
  const focus = placeOf(root, focusNode, focusOffset!);
  return anchor && focus && { anchor, focus };
}

export function select(root: HTMLElement, anchor: Place, focus: Place = anchor): void {
  window.getSelection()?.setBaseAndExtent(...pointOf(root, anchor), ...pointOf(root, focus));
}

export function inOrder({ anchor, focus }: Selected): [from: Place, to: Place] {
  const forward = anchor.line < focus.line || (anchor.line === focus.line && anchor.at <= focus.at);
  return forward ? [anchor, focus] : [focus, anchor];
}

/** The lines a command changes. One where the selection only arrives at the beginning is out. */
export function selectedLines(root: HTMLElement, selected: Selected): HTMLElement[] {
  const [from, to] = inOrder(selected);
  const last = to.at === 0 && to.line > from.line ? to.line : to.line + 1;
  return linesOf(root).slice(from.line, last);
}

/** What is written in the line before the caret, as it is in the file. */
export function textBefore(root: HTMLElement, { line, at }: Place): string {
  const element = linesOf(root)[line];
  if (!element) return '';
  const range = document.createRange();
  range.setStart(element, 0);
  range.setEnd(...pointOf(root, { line, at }));
  return textOf([...range.cloneContents().childNodes, document.createElement('br')]);
}

/** Without the empty pieces a change leaves. An empty line needs a line break to have height. */
function fill(line: HTMLElement): void {
  line.normalize();
  for (const node of contentOf(line))
    if (node instanceof Element && sizeOf(node) === 0) node.remove();
  if (isEmpty(line) && !hasPlaceholder(contentOf(line)))
    line.insertBefore(document.createElement('br'), [...line.children].find(isList) ?? null);
}

function write(line: HTMLElement, content: readonly Node[]): void {
  const own = contentOf(line);
  if (hasPlaceholder(own)) (own.at(-1) as Element).remove();
  const inner = [...line.children].find(isList);
  const text = document.createDocumentFragment();
  text.append(...content);
  line.insertBefore(text, inner ?? null);
  fill(line);
}

function listOf(tag: string, items: readonly Element[], start = 1): HTMLElement {
  const list = document.createElement(tag);
  if (tag === 'ol' && start !== 1) list.setAttribute('start', String(start));
  list.append(...items);
  return list;
}

const numberOf = (item: Element) =>
  Number(item.parentElement?.getAttribute('start') ?? 1) +
  [...item.parentElement!.children].indexOf(item);

/** The items go to the end of a list inside of this one. */
function nest(item: Element, items: readonly Element[], tag: string): void {
  const inner = [...item.children].findLast((child) => child.localName === tag && isList(child));
  if (inner) inner.append(...items);
  else item.append(listOf(tag, items));
}

const itemsAfter = (item: Element) => {
  const all = [...item.parentElement!.children];
  return all.slice(all.indexOf(item) + 1);
};

const dropEmptyList = (list: Element) => {
  if (!list.firstElementChild) list.remove();
};

/** Another element with the same content. */
export function become(line: HTMLElement, tag: string): HTMLElement {
  const element = document.createElement(tag);
  element.append(...line.childNodes);
  line.replaceWith(element);
  return element;
}

/** An item goes up one level; from the first one, it leaves the list and is a paragraph. */
export function outdent(item: HTMLElement): HTMLElement {
  const list = item.parentElement!;
  const after = itemsAfter(item);
  const parent = list.parentElement!;
  if (parent.localName === 'li') {
    if (after.length > 0) nest(item, after, list.localName);
    parent.after(item);
    dropEmptyList(list);
    return item;
  }
  const rest = after.length > 0 ? [listOf(list.localName, after, numberOf(after[0]!))] : [];
  const line = document.createElement('p');
  const inner = [...item.children].filter(isList);
  line.append(...contentOf(item));
  fill(line);
  list.after(line, ...inner, ...rest);
  item.remove();
  dropEmptyList(list);
  return line;
}

/** An item goes inside of the one above it. */
export function indent(item: HTMLElement): void {
  const above = item.previousElementSibling;
  if (above) nest(above, [item], item.parentElement!.localName);
}

/** The items selected, without the ones that go along inside of another. */
export const outerItems = (lines: readonly HTMLElement[]) =>
  lines.filter(
    (line) => isItem(line) && !lines.some((other) => other !== line && other.contains(line)),
  );

function outOfLists(line: HTMLElement): HTMLElement {
  let result = line;
  while (isItem(result)) result = outdent(result);
  return result;
}

/** Titles, quotes or paragraphs. The same again is a paragraph. */
export function setTitle(lines: readonly HTMLElement[], tag: Tag): void {
  const next = lines.every((line) => line.localName === tag) ? 'p' : tag;
  for (const line of lines) become(outOfLists(line), next);
}

/** Items of a list, which it returns. The same list again is paragraphs. */
export function setList(lines: readonly HTMLElement[], tag: ListTag): HTMLElement[] {
  if (lines.every((line) => line.parentElement!.localName === tag)) return lines.map(outOfLists);
  return lines.map((line) => {
    if (isItem(line)) {
      if (line.parentElement!.localName !== tag) become(line.parentElement!, tag);
      return line;
    }
    const item = become(line, 'li');
    const above = item.previousElementSibling;
    const below = item.nextElementSibling;
    if (above?.localName === tag) above.append(item);
    else {
      const list = document.createElement(tag);
      item.replaceWith(list);
      list.append(item);
    }
    if (below?.localName === tag && line === lines.at(-1)) {
      item.parentElement!.append(...below.children);
      below.remove();
    }
    return item;
  });
}

/** The line leaves, and the items inside of it take its place. */
export function removeLine(line: HTMLElement): void {
  const list = isItem(line) ? line.parentElement : null;
  if (list)
    line.before(...[...line.children].filter(isList).flatMap((inner) => [...inner.children]));
  line.remove();
  if (list) dropEmptyList(list);
}

/** What is written in the second line goes to the end of the first one. */
export function join(line: HTMLElement, next: HTMLElement): void {
  const content = contentOf(next);
  removeLine(next);
  if (hasPlaceholder(content)) content.pop();
  write(line, content);
}

/** The line is cut at this place. What was after it, with the lists inside, is another line. */
export function split(root: HTMLElement, place: Place): HTMLElement {
  const line = linesOf(root)[place.line]!;
  const range = document.createRange();
  range.setStart(...pointOf(root, place));
  range.setEnd(line, line.childNodes.length);
  const next = document.createElement(line.localName);
  next.append(range.extractContents());
  if (line.dataset.check) next.dataset.check = 'open';
  line.after(next);
  fill(line);
  fill(next);
  // After a title comes its text.
  return isTitle(next) && isEmpty(next) ? become(next, 'p') : next;
}

/** Erases what is selected, also through several lines. */
export function eraseSelection(root: HTMLElement): Place | null {
  const selected = readSelection(root);
  if (!selected) return null;
  const [from, to] = inOrder(selected);
  if (from.line === to.line && from.at === to.at) return from;
  const lines = linesOf(root);
  const [first, last] = [lines[from.line]!, lines[to.line]!];
  const range = document.createRange();
  range.setStart(...pointOf(root, from));
  range.setEnd(...pointOf(root, to));
  range.deleteContents();
  if (first !== last)
    for (;;) {
      const all = linesOf(root);
      const next = all[all.indexOf(first) + 1];
      if (!next) break;
      join(first, next);
      if (next === last) break;
    }
  fill(first);
  // With all of a title gone, and more, what comes is text.
  if (first !== last && isTitle(first) && isEmpty(first)) become(first, 'p');
  select(root, from);
  return from;
}

/** Inside of the line where the caret is. */
export function insertInline(root: HTMLElement, place: Place, nodes: readonly Node[]): void {
  const line = linesOf(root)[place.line]!;
  const size = lengthOf(nodes);
  if (isEmpty(line)) contentOf(line).forEach((node) => node.parentNode?.removeChild(node));
  const placed = hasPlaceholder(contentOf(line));
  const range = document.createRange();
  range.setStart(...pointOf(root, place));
  const content = document.createDocumentFragment();
  content.append(...nodes);
  range.insertNode(content);
  line.normalize();
  // A line break at the end has no height by itself.
  const last = contentOf(line).at(-1);
  if (!placed && last?.nodeName === 'BR') (last as Element).after(document.createElement('br'));
  select(root, { line: place.line, at: place.at + size });
}

/** Whole blocks where the caret is: the line is cut in two, and its ends join the text around. */
export function insertBlocks(root: HTMLElement, place: Place, nodes: HTMLElement[]): void {
  const line = linesOf(root)[place.line]!;
  const after = split(root, place);
  const [first] = nodes;
  if (isItem(line) && nodes.length === 1 && isList(first!)) {
    line.after(...first.children);
  } else {
    // Out of the list: its other items continue below.
    let top = after;
    while (top.parentElement !== root) {
      const list = top.parentElement!;
      const outer = list.parentElement!;
      const items = [top, ...itemsAfter(top)];
      if (outer === root) {
        top = listOf(list.localName, items, numberOf(top));
        list.after(top);
      } else outer.after(...items);
    }
    top.before(...nodes);
  }
  const all = linesOf(root);
  const last = all[all.indexOf(after) - 1]!;
  const at = endOf(last);
  if (isEmpty(after) || (last.localName === 'p' && !standsAlone(last))) join(last, after);
  if (first!.localName === 'p' && !standsAlone(first!)) join(line, first!);
  else if (isEmpty(line)) removeLine(line);
  const kept = last.isConnected ? last : line;
  select(root, { line: linesOf(root).indexOf(kept), at });
}

/** Only what a note has: the browser may bring its own elements when it erases or replaces text. */
export function tidy(root: HTMLElement): void {
  const strange = root.querySelector('span, font, div, [style], ul > :not(li), ol > :not(li)');
  const loose = [...root.childNodes].some(
    (node) => !(node instanceof Element && (node.matches(LINES) || isList(node))),
  );
  if (!strange && !loose && root.firstChild) return;
  const selection = window.getSelection();
  const { anchorNode, anchorOffset = 0 } = selection ?? {};
  for (const element of root.querySelectorAll('[style]')) element.removeAttribute('style');
  for (const element of root.querySelectorAll('span, font'))
    element.replaceWith(...element.childNodes);
  for (const list of root.querySelectorAll(':is(ul, ol) > :is(ul, ol)')) {
    const above = list.previousElementSibling;
    if (above) above.append(list);
    else list.replaceWith(...list.children);
  }
  let line: HTMLElement | null = null;
  for (const node of [...root.childNodes]) {
    const known = node instanceof Element && (node.matches(LINES) || isList(node));
    if (known) line = null;
    else if (node.nodeName === 'DIV') become(node as HTMLElement, 'p');
    else {
      if (!line) {
        line = document.createElement('p');
        node.before(line);
      }
      line.append(node);
    }
  }
  if (!root.firstChild) root.append(document.createElement('p'));
  linesOf(root).forEach(fill);
  if (anchorNode instanceof Text && root.contains(anchorNode))
    selection?.collapse(anchorNode, anchorOffset);
  else if (anchorNode && root.contains(document.activeElement)) select(root, { line: 0, at: 0 });
}

/** What scrolls the text: the window of the note, or whatever has the field in it. */
function scrollerOf(root: HTMLElement): HTMLElement | null {
  let found = root.parentElement;
  while (found && !/auto|scroll/.test(getComputedStyle(found).overflowY))
    found = found.parentElement;
  return found;
}

/** Scrolls only as much as needed for the caret to be in sight, above the tools of the text. */
export function revealCaret(root: HTMLElement): void {
  const selection = window.getSelection();
  const scroller = scrollerOf(root);
  if (!scroller || !selection?.rangeCount || !root.contains(selection.focusNode)) return;
  const range = selection.getRangeAt(0);
  const { focusNode } = selection;
  const element = focusNode instanceof Element ? focusNode : focusNode!.parentElement!;
  const caret = range.getClientRects()[0] ?? element.getBoundingClientRect();
  const area = scroller.getBoundingClientRect();
  const margin = 24;
  const tools = scroller.querySelector<HTMLElement>('[data-slot=note-tools]')?.offsetHeight;
  // The tools stick above the padding of what scrolls.
  const end =
    area.bottom -
    (tools ? tools + parseFloat(getComputedStyle(scroller).paddingBottom) + 8 : margin);
  if (caret.bottom > end) scroller.scrollTop += caret.bottom - end;
  else if (caret.top < area.top + margin) scroller.scrollTop -= area.top + margin - caret.top;
}
