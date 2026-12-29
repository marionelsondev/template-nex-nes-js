import { opensOutside } from './markdown';
import { markRule, noteMarkdown } from './markdown-note';

/**
 * What was copied from a page, a document or Word, as the Markdown of a note. The text only gives
 * its words and its simplest format: titles, lists, tables, bold and italic; when `rich`, also
 * links, code, strikethrough, check boxes, quotes and rules.
 */

const BLOCKS =
  'address, article, aside, blockquote, dd, details, dl, dt, fieldset, figcaption, figure, footer, form, header, main, nav, section, summary, td, th, tr, tbody, thead, tfoot, table, caption';
const RICH = 'a, code, del, s, strike, blockquote, [data-rule]';
const KNOWN = 'h1, h2, h3, h4, h5, h6, p, div, ul, ol, li, br, strong, b, em, i';
const FORMAT = 'h1, h2, h3, h4, h5, h6, ul, ol, strong, b, em, i, [data-lines]';

const squeezed = (text: string) => text.replace(/[\s\u00a0]+/g, ' ');

function replaced(element: Element, tag: string, text?: string): HTMLElement {
  const next = element.ownerDocument.createElement(tag);
  if (text === undefined) next.append(...element.childNodes);
  else next.textContent = text;
  element.replaceWith(next);
  return next;
}

/** Text that already has its line breaks and stays as it is. */
function asLines(element: Element, text: string): void {
  replaced(element, 'p', text).dataset.lines = '';
}

/** Rows and columns stay a table. One that only gives shape to a page is just its text. */
function readTable(table: HTMLTableElement): void {
  const rows = [...table.rows].map((row) =>
    [...row.cells].map((cell) => squeezed(cell.textContent).trim().replace(/\|/g, '\\|')),
  );
  const columns = Math.max(0, ...rows.map((row) => row.length));
  if (columns < 2 || table.querySelector('table, ul, ol, h1, h2, h3')) return;
  const [head, ...body] = rows.map(
    (row) => `| ${Array.from({ length: columns }, (_, index) => row[index] ?? '').join(' | ')} |`,
  );
  const line = `|${' --- |'.repeat(columns)}`;
  asLines(table, [head, line, ...body].join('\n'));
}

/** Word writes a list as paragraphs, with the mark and the level in their style. */
function readWordItem(item: HTMLElement): void {
  const level = Number(/mso-list:[^;]*level(\d)/.exec(item.getAttribute('style')!)?.[1] ?? 1);
  const mark = item.querySelector('[style*="mso-list:Ignore" i]');
  const [, number] = /^(\w+)[.)]/.exec(mark?.textContent.trim() ?? '') ?? [];
  mark?.remove();
  const start = number ? `${Number.parseInt(number, 10) || 1}.` : '-';
  item.prepend(`${'\u2003'.repeat(level - 1)}${start} `);
}

/** What only a rich text keeps. The rest of these elements leaves with their marks. */
function readRich(body: HTMLElement): void {
  const each = (selector: string, change: (element: HTMLElement) => void) =>
    body.querySelectorAll<HTMLElement>(selector).forEach(change);
  each('li:has(> input[type=checkbox], > p > input[type=checkbox], > label > input)', (item) => {
    const box = item.querySelector('input')!;
    item.dataset.check = box.hasAttribute('checked') ? 'done' : 'open';
    if (box.nextSibling instanceof Text) box.nextSibling.data = box.nextSibling.data.trimStart();
    box.remove();
  });
  each('a', (link) => {
    if (!opensOutside(link.getAttribute('href') ?? '') || !link.textContent.trim())
      link.replaceWith(...link.childNodes);
  });
  each('hr', (rule) => markRule(replaced(rule, 'p')));
  // A quote has only text: with a list or a title inside, these are worth more.
  each('blockquote', (quote) => {
    if (quote.querySelector('ul, ol, h1, h2, h3, h4, h5, h6, pre, table, [data-lines]')) {
      replaced(quote, 'div');
      return;
    }
    const lines = [...quote.querySelectorAll('p, div')].filter(
      (line) => !line.querySelector('p, div'),
    );
    if (lines.length > 0)
      quote.replaceChildren(
        ...lines.flatMap((line, index) => [
          ...(index > 0 ? [quote.ownerDocument.createElement('br')] : []),
          ...line.childNodes,
        ]),
      );
  });
}

/** Null: there is no format in it, and the plain text says everything. */
export function markdownFromHtml(html: string, rich = false): string | null {
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  // What comes from a note is already Markdown, and a code editor only paints its text.
  if (body.querySelector('[data-note], [style*="white-space: pre;"]')) return null;
  const each = (selector: string, change: (element: HTMLElement) => void) =>
    body.querySelectorAll<HTMLElement>(selector).forEach(change);

  each('script, style, template, title', (element) => element.remove());
  each('table', (table) => readTable(table as HTMLTableElement));
  each('pre', (code) =>
    asLines(code, `\`\`\`\n${code.textContent.replace(/\r\n?/g, '\n').replace(/\n$/, '')}\n\`\`\``),
  );
  each('p[style*="mso-list" i]', readWordItem);
  each('[style]', (element) => {
    const { fontWeight, fontStyle } = element.style;
    if (/^(b|strong)$/.test(element.localName)) {
      if (/^(normal|400)$/.test(fontWeight)) replaced(element, 'span');
    } else if (element.localName === 'span') {
      if (fontStyle === 'italic') replaced(element, 'em');
      else if (/^(bold|[6-9]00)$/.test(fontWeight)) replaced(element, 'strong');
    }
  });
  if (rich) readRich(body);
  // A title is already bold, and an item has only text and lists.
  each(':is(h1, h2, h3, h4, h5, h6) :is(b, strong)', (mark) =>
    mark.replaceWith(...mark.childNodes),
  );
  each(BLOCKS, (block) => {
    if (!rich || block.localName !== 'blockquote') replaced(block, 'div');
  });
  each(`:not(${rich ? `${KNOWN}, ${RICH}` : KNOWN})`, (element) =>
    element.replaceWith(...element.childNodes),
  );
  each('li :is(p, div):has(ul, ol)', (block) => block.replaceWith(...block.childNodes));

  const texts = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  for (let node = texts.nextNode() as Text | null; node; node = texts.nextNode() as Text | null)
    if (!node.parentElement!.closest('[data-lines]'))
      node.data = node.data.replace(/[ \t\r\n\u00a0]+/g, ' ');
  if (
    !body.querySelector(rich ? `${FORMAT}, ${RICH}` : FORMAT) &&
    !/^[\u2003]*(-|\d+\.) /m.test(body.textContent)
  )
    return null;
  return (
    noteMarkdown(body, rich)
      .replace(/^ (?=\S)| +$/gm, '')
      .replace(/^ +$/gm, '')
      .replace(/\u2003/g, '   ')
      .replace(/\n{3,}/g, '\n\n')
      // The items of Word, one below the other.
      .replace(/^( *(?:-|\d+\.) .*)\n\n(?= *(?:-|\d+\.) )/gm, '$1\n')
      .trim() || null
  );
}
