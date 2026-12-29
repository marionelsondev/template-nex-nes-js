import { opensOutside } from '@/lib/markdown';
import { linkElement, markRule } from '@/lib/markdown-note';
import { isItem, isRule, linesOf, readSelection, select, setList, setTitle } from './note-dom';

/** What a text has beyond a simple note: boxes to mark, rules, links and code. */
export const isRich = (root: HTMLElement) => root.hasAttribute('data-rich');

/** Items with a box to mark. The same again is paragraphs. */
export function setCheck(lines: readonly HTMLElement[]): void {
  if (lines.every((line) => line.dataset.check)) {
    setTitle(lines, 'p');
    return;
  }
  const listed = lines.every((line) => isItem(line) && line.parentElement!.localName === 'ul');
  for (const item of listed ? lines : setList(lines, 'ul')) item.dataset.check ??= 'open';
}

export const switchCheck = (item: HTMLElement) => {
  item.dataset.check = item.dataset.check === 'done' ? 'open' : 'done';
};

function lineAfter(line: HTMLElement): HTMLElement {
  const next = document.createElement('p');
  next.append(document.createElement('br'));
  line.after(next);
  return next;
}

/** The line of the caret becomes a rule, and the text goes on below it. */
export function makeRule(root: HTMLElement): void {
  const at = readSelection(root)?.focus.line;
  const line = at === undefined ? undefined : linesOf(root)[at];
  if (at === undefined || line?.localName !== 'p') return;
  const next = lineAfter(line);
  if (line.textContent) {
    // What was written stays, and the rule comes after it.
    const rule = lineAfter(line);
    markRule(rule);
    select(root, { line: at + 2, at: 0 });
  } else {
    markRule(line);
    select(root, { line: at + 1, at: 0 });
  }
  next.normalize();
}

/** After a rule there is always where to write, and what is no longer one is text again. */
export function tidyRules(root: HTMLElement): void {
  for (const line of linesOf(root).filter(isRule))
    if (line.textContent !== '---') {
      delete line.dataset.rule;
      line.removeAttribute('contenteditable');
    }
  const last = root.lastElementChild as HTMLElement | null;
  if (last && isRule(last)) lineAfter(last);
}

/** What a person types as an address, ready to open. Null: it is not one that a link may open. */
export function addressOf(typed: string): string | null {
  const text = typed.trim();
  const full = /^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(text)
    ? `mailto:${text}`
    : /^(?:[\w-]+\.)+[a-z]{2,}(?:[/?#:]\S*)?$/i.test(text)
      ? `https://${text}`
      : text;
  if (!opensOutside(full) || !URL.canParse(full)) return null;
  // They would end the link before its time.
  return full.replace(/\s/g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29');
}

/** An address just written, before the caret, becomes a link. */
export function linkWritten(root: HTMLElement): void {
  const { anchorNode: node, anchorOffset = 0, isCollapsed } = window.getSelection() ?? {};
  if (!isCollapsed || !(node instanceof Text) || !root.contains(node)) return;
  if (node.parentElement!.closest('a, code')) return;
  const found =
    /(?:^|[\s(])((?:https?:\/\/|www\.)\S*[^\s.,;:!?'")\]*_~])[.,;:!?'")\]]*[ \u00a0]?$/i.exec(
      node.data.slice(0, anchorOffset),
    );
  const href = found && addressOf(found[1]!);
  if (!href) return;
  const start = found.index + found[0].indexOf(found[1]!);
  const address = node.splitText(start);
  const rest = address.splitText(found[1]!.length);
  const link = linkElement(href);
  address.replaceWith(link);
  link.append(address);
  window.getSelection()!.collapse(rest, anchorOffset - start - found[1]!.length);
}

/** The code or the link the caret is at the end of, and what it says. */
export interface Edge {
  element: HTMLElement;
  text: string;
}
export function edgeOf(root: HTMLElement): Edge | null {
  const selection = window.getSelection();
  const node = selection?.anchorNode;
  const element = (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>(
    'a, code',
  );
  if (!selection?.isCollapsed || !element || !root.contains(element)) return null;
  const range = document.createRange();
  range.selectNodeContents(element);
  range.setStart(node!, selection.anchorOffset);
  return range.toString() === '' ? { element, text: element.textContent } : null;
}

/** What was typed right after code or a link is not part of it: the browser put it inside. */
export function leaveEdge({ element, text }: Edge): void {
  const { anchorNode: node, anchorOffset = 0 } = window.getSelection() ?? {};
  const added = element.textContent.slice(text.length);
  if (!added || !element.textContent.startsWith(text)) return;
  if (!(node instanceof Text) || !element.contains(node) || !node.data.endsWith(added)) return;
  const at = anchorOffset - (node.length - added.length);
  node.deleteData(node.length - added.length, added.length);
  const outside = document.createTextNode(added);
  element.after(outside);
  window.getSelection()!.collapse(outside, Math.max(0, at));
}

/** The link the selection is in, or that is in the selection. */
export function selectedLink(root: HTMLElement): HTMLAnchorElement | null {
  const selection = window.getSelection();
  if (!selection?.rangeCount || !root.contains(selection.anchorNode)) return null;
  const node = selection.anchorNode;
  const around = (node instanceof Element ? node : node?.parentElement)?.closest('a');
  if (around && root.contains(around)) return around;
  const range = selection.getRangeAt(0);
  return [...root.querySelectorAll('a')].find((link) => range.intersectsNode(link)) ?? null;
}

/** Links what is selected; without an address, it is only text. */
export function setLink(root: HTMLElement, href: string | null): void {
  const selection = window.getSelection()!;
  const link = selectedLink(root);
  if (link && (selection.isCollapsed || link.contains(selection.focusNode)))
    selection.selectAllChildren(link);
  if (!href) document.execCommand('unlink');
  else if (selection.isCollapsed) {
    const added = linkElement(href);
    added.append(href.replace(/^mailto:/, ''));
    selection.getRangeAt(0).insertNode(added);
    selection.selectAllChildren(added);
  } else document.execCommand('createLink', false, href);
  for (const made of root.querySelectorAll('a:not([rel])')) {
    made.setAttribute('target', '_blank');
    made.setAttribute('rel', 'noopener noreferrer');
  }
  selection.collapseToEnd();
}
