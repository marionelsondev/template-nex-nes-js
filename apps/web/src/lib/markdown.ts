import { returnPath } from './access';

/** Reads the Markdown the editor of notes keeps (`note-reader.ts`): only the tree, no HTML. */
export type Inline =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  | { type: 'break' }
  | { type: 'strong' | 'em' | 'del'; children: Inline[] }
  | { type: 'link'; href: string; children: Inline[] };

const ESCAPABLE = /[!-/:-@[-`{-~]/;
/** Deeper than this nobody reads, and a hostile text cannot exhaust the stack. */
const MAX_DEPTH = 12;

/** End of a bracket pair opened at `from`, ignoring escaped ones. -1: it does not close. */
function closing(source: string, from: number, open: string, close: string): number {
  let depth = 0;
  for (let index = from; index < source.length; index++) {
    const char = source[index];
    if (char === '\\') index++;
    else if (char === open) depth++;
    else if (char === close && --depth === 0) return index;
    else if (close === ')' && char === '\n') return -1;
  }
  return -1;
}

interface LinkSpan {
  /** Position after the link. */
  end: number;
  label: string;
  href: string;
}

/** The link `[label](href)` that starts at `from`. The label may have balanced brackets. */
function readLink(source: string, from: number, partial = false): LinkSpan | null {
  if (source[from] !== '[') return null;
  const labelEnd = closing(source, from, '[', ']');
  if (labelEnd < 0) return null;
  const label = source.slice(from + 1, labelEnd);
  if (source[labelEnd + 1] !== '(') return null;
  const hrefEnd = closing(source, labelEnd + 1, '(', ')');
  if (hrefEnd < 0)
    // The address is still arriving: only the name, until it is complete.
    return partial && !/\s/.test(source.slice(labelEnd + 2))
      ? { end: source.length, label, href: '' }
      : null;
  const target = source.slice(labelEnd + 2, hrefEnd).trim();
  const href = target.startsWith('<')
    ? target.slice(1, target.indexOf('>') < 0 ? undefined : target.indexOf('>'))
    : (target.split(/\s/, 1)[0] ?? '');
  return { end: hrefEnd + 1, label, href };
}

/**
 * What was already looked for in a line: a text with thousands of marks that never close would be
 * read again from each one of them, and hold the screen.
 */
class Lookup {
  private readonly links = new Map<number, LinkSpan | null>();
  /** The marks that do not close from here on. */
  private readonly open = new Set<string>();
  constructor(private readonly source: string) {}

  link(from: number): LinkSpan | null {
    if (this.source.indexOf('](', from) < 0) return null;
    let link = this.links.get(from);
    if (link === undefined) this.links.set(from, (link = readLink(this.source, from)));
    return link;
  }
  closing(from: number, mark: string): number {
    if (this.open.has(mark)) return -1;
    const end = closingMark(this.source, from, mark, this);
    if (end < 0) this.open.add(mark);
    return end;
  }
  /** Inside of a link that stays as text, marks count again. */
  enter(): void {
    this.open.clear();
  }
}

/** Position of the closing `mark`, outside code and links. -1: not closed. */
function closingMark(source: string, from: number, mark: string, lookup: Lookup): number {
  const char = mark[0]!;
  for (let index = from; index < source.length; index++) {
    const current = source[index]!;
    if (current === '\\') {
      index++;
    } else if (current === '`') {
      const run = /^`+/.exec(source.slice(index))![0];
      const end = source.indexOf(run, index + run.length);
      index = (end < 0 ? index : end) + run.length - 1;
    } else if (current === '[') {
      const link = lookup.link(index);
      if (link) index = link.end - 1;
    } else if (current === char) {
      let end = index;
      while (source[end] === char) end++;
      const length = end - index;
      const closes =
        !/\s/.test(source[index - 1] ?? ' ') &&
        (char !== '_' || !/[\p{L}\p{N}]/u.test(source[end] ?? ''));
      // `**a *b***`: the strong mark is the last of the run.
      if (closes && mark.length === 1 && length !== 2) return index;
      if (closes && mark.length === 2 && length >= 2) return end - 2;
      index = end - 1;
    }
  }
  return -1;
}

const marks = [
  { mark: '**', type: 'strong' },
  { mark: '__', type: 'strong' },
  { mark: '~~', type: 'del' },
  { mark: '*', type: 'em' },
  { mark: '_', type: 'em' },
] as const;

/** What a link may open. */
export const opensOutside = (href: string) => /^(?:https?:\/\/|mailto:)[^\s]/i.test(href);

/** `strict`: an image, or a link that opens nothing outside nor a record, stays as it was typed. */
export function parseInline(
  source: string,
  partial = false,
  links = true,
  depth = 0,
  strict = false,
): Inline[] {
  const nodes: Inline[] = [];
  const lookup = new Lookup(source);
  let text = '';
  const push = (node: Inline) => {
    if (text) nodes.push({ type: 'text', text });
    text = '';
    nodes.push(node);
  };
  let index = 0;
  while (index < source.length) {
    const char = source[index]!;
    const rest = source.slice(index);
    if (char === '\\' && ESCAPABLE.test(source[index + 1] ?? '')) {
      text += source[index + 1];
      index += 2;
      continue;
    }
    if (char === '\n') {
      text = text.replace(/[ \\]+$/, '');
      push({ type: 'break' });
      index++;
      continue;
    }
    if (char === '`') {
      const run = /^`+/.exec(rest)![0];
      const end = source.indexOf(run, index + run.length);
      if (end >= 0 || (partial && rest.length > run.length)) {
        const code = source.slice(index + run.length, end < 0 ? undefined : end);
        push({ type: 'code', text: code.replace(/^ (.+) $/, '$1') });
        index = end < 0 ? source.length : end + run.length;
      } else {
        text += run;
        index += run.length;
      }
      continue;
    }
    const image = !strict && char === '!' && source[index + 1] === '[';
    if (char === '[' || image) {
      const at = index + (image ? 1 : 0);
      const link = partial ? readLink(source, at, true) : lookup.link(at);
      if (link && (!strict || opensOutside(link.href) || returnPath(link.href) !== null)) {
        const children =
          depth < MAX_DEPTH
            ? parseInline(link.label || link.href, partial, false, depth + 1, strict)
            : [{ type: 'text' as const, text: link.label }];
        if (links && link.href) push({ type: 'link', href: link.href, children });
        else for (const child of children) push(child);
        index = link.end;
        continue;
      }
      if (link) lookup.enter();
    }
    if (links && (char === '<' || char === 'h')) {
      const angle = /^<(https?:\/\/[^\s<>]+)>/i.exec(rest);
      const bare =
        !angle && !/[\p{L}\p{N}]/u.test(source[index - 1] ?? '')
          ? /^https?:\/\/[^\s<>]+/i.exec(rest)
          : null;
      let href = angle?.[1] ?? bare?.[0].replace(/[.,;:!?'"*_\]]+$/, '');
      if (bare && href?.endsWith(')') && !href.includes('(')) href = href.replace(/\)+$/, '');
      if (href) {
        push({ type: 'link', href, children: [{ type: 'text', text: href }] });
        index += angle ? angle[0].length : href.length;
        continue;
      }
    }
    const found = marks.find(({ mark }) => rest.startsWith(mark));
    if (found && depth < MAX_DEPTH) {
      const { mark, type } = found;
      const start = index + mark.length;
      const opens =
        /\S/.test(source[start] ?? ' ') &&
        (mark[0] !== '_' || !/[\p{L}\p{N}]/u.test(source[index - 1] ?? ''));
      const end = opens ? lookup.closing(start, mark) : -1;
      if (end > start || (opens && partial && end < 0)) {
        const inner = source.slice(start, end < 0 ? undefined : end);
        push({ type, children: parseInline(inner, partial, links, depth + 1, strict) });
        index = end < 0 ? source.length : end + mark.length;
        continue;
      }
      // The mark arrived and its text did not: nothing to show yet.
      if (partial && start >= source.length) break;
      text += mark;
      index = start;
      continue;
    }
    text += char;
    index++;
  }
  if (text) nodes.push({ type: 'text', text });
  return nodes;
}

/** A text where only bold and italic were read: all the rest is as it was typed. */
type Emphasis = string | { type: 'strong' | 'em'; children: Emphasis[] };

/** Joining the pieces again, with `**` and `*` around them, gives back the same source. */
export function readEmphasis(source: string, depth = 0): Emphasis[] {
  const pieces: Emphasis[] = [];
  const lookup = new Lookup(source);
  let text = '';
  let index = 0;
  while (index < source.length) {
    const char = source[index]!;
    let end = index + 1;
    if (char === '\\') end++;
    else if (char === '`') {
      const run = /^`+/.exec(source.slice(index))![0];
      const close = source.indexOf(run, index + run.length);
      end = (close < 0 ? index : close) + run.length;
    } else if (char === '[') end = lookup.link(index)?.end ?? end;
    else if (char === '*') {
      const mark = source.startsWith('**', index) ? '**' : '*';
      const start = index + mark.length;
      const close =
        depth < MAX_DEPTH && /\S/.test(source[start] ?? ' ') ? lookup.closing(start, mark) : -1;
      if (close > start) {
        if (text) pieces.push(text);
        text = '';
        pieces.push({
          type: mark === '*' ? 'em' : 'strong',
          children: readEmphasis(source.slice(start, close), depth + 1),
        });
        index = close + mark.length;
        continue;
      }
      end = start;
    }
    text += source.slice(index, end);
    index = end;
  }
  if (text) pieces.push(text);
  return pieces;
}

export const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const HEADING = /^ {0,3}(#{1,6})(?:\s+(.*?))?(?:\s+#+)?\s*$/;
const RULE = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
const QUOTE = /^ {0,3}> ?/;
const ITEM = /^(\s*)([-*+•]|\d{1,9}[.)])(?:(\s+)(.*))?$/;
const DELIMITER = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

/** The item of a list a line starts, if it starts one. */
export function readItem(line: string) {
  const match = ITEM.exec(line);
  if (!match || RULE.test(line)) return null;
  const [, indent = '', marker = '', gap = '', text = ''] = match;
  const ordered = /\d/.test(marker);
  if (!gap && ordered) return null;
  return {
    indent: indent.length,
    ordered,
    start: ordered ? Number.parseInt(marker, 10) : 1,
    content: indent.length + marker.length + Math.min(Math.max(gap.length, 1), 4),
    text,
  };
}

/** The cells of a row: `|` splits, except escaped or inside code. */
function cells(line: string): string[] {
  const row = line.trim().replace(/^\|/, '');
  const result: string[] = [];
  let cell = '';
  let code = false;
  for (let index = 0; index < row.length; index++) {
    const char = row[index]!;
    if (char === '\\' && row[index + 1] === '|') {
      cell += '|';
      index++;
    } else if (char === '|' && !code) {
      result.push(cell.trim());
      cell = '';
    } else {
      if (char === '`') code = !code;
      cell += char;
    }
  }
  if (cell.trim()) result.push(cell.trim());
  return result;
}

const isTable = (lines: readonly string[], index: number) => {
  const head = lines[index]!;
  const delimiter = lines[index + 1];
  return (
    head.includes('|') &&
    delimiter !== undefined &&
    delimiter.includes('-') &&
    DELIMITER.test(delimiter) &&
    cells(delimiter).length === cells(head).length
  );
};

export function startsBlock(lines: readonly string[], index: number): boolean {
  const line = lines[index]!;
  const listed = readItem(line);
  return (
    FENCE.test(line) ||
    HEADING.test(line) ||
    RULE.test(line) ||
    QUOTE.test(line) ||
    // "2026. Foi um bom ano" in the middle of a paragraph is not a list.
    (listed !== null && listed.text !== '' && (!listed.ordered || listed.start === 1)) ||
    isTable(lines, index)
  );
}
