import Link from 'next/link';
import type { ReactNode } from 'react';
import { readNote, toggleCheck, type NoteBlock, type Piece } from '@/lib/note-reader';
import { cn } from '@/lib/utils';

const plain = (pieces: readonly Piece[]): string =>
  pieces.map((piece) => (typeof piece === 'string' ? piece : plain(piece.children))).join('');

const inlines = (pieces: readonly Piece[]): ReactNode =>
  pieces.map((piece, index) => {
    if (typeof piece === 'string') return piece;
    if (piece.type === 'link' && piece.href.startsWith('/'))
      return (
        <Link key={index} href={piece.href} className="relative">
          {inlines(piece.children)}
        </Link>
      );
    if (piece.type === 'link')
      return (
        <a
          key={index}
          href={piece.href}
          target="_blank"
          rel="noopener noreferrer"
          className="relative"
        >
          {inlines(piece.children)}
        </a>
      );
    const Mark = piece.type;
    return <Mark key={index}>{inlines(piece.children)}</Mark>;
  });

const lines = (texts: readonly Piece[][]): ReactNode =>
  texts.map((text, index) => (
    <span key={index}>
      {index > 0 && <br />}
      {inlines(text)}
      {index === texts.length - 1 && !plain(text) && <br />}
    </span>
  ));

function blockOf(block: NoteBlock, key: number, onCheck?: (line: number) => void): ReactNode {
  if (!('items' in block)) {
    if (block.tag === 'hr') return <div key={key} role="separator" data-rule="" />;
    const Line = block.tag;
    return (
      <Line key={key} data-code={block.code ? '' : undefined}>
        {lines(block.lines)}
      </Line>
    );
  }
  const List = block.tag;
  return (
    <List key={key} start={block.tag === 'ol' ? block.start : undefined}>
      {block.items.map((item, index) => (
        <li key={index} data-check={item.check ?? undefined}>
          {item.check &&
            (onCheck ? (
              <button
                type="button"
                role="checkbox"
                aria-checked={item.check === 'done'}
                aria-label={item.lines.map(plain).join(' ') || 'Item sem texto'}
                onClick={() => onCheck(item.line)}
                className="focus-visible:ring-ring absolute top-[calc((1lh-24px)/2)] -left-6.5 size-6 rounded-md outline-none focus-visible:ring-2 pointer-coarse:top-[calc((1lh-40px)/2)] pointer-coarse:-left-9 pointer-coarse:size-10"
              />
            ) : (
              <span className="sr-only">{item.check === 'done' ? 'Feito: ' : 'A fazer: '}</span>
            ))}
          {lines(item.lines)}
          {item.inner.map((inner, at) => blockOf(inner, at, onCheck))}
        </li>
      ))}
    </List>
  );
}

/** A text in Markdown, as it is read. Its elements are made one by one: it never becomes HTML. */
export function FormattedText({
  text,
  className,
  onChange,
}: {
  text: string;
  className?: string | undefined;
  /** With it, the check boxes can be marked: it gets the text with the box changed. */
  onChange?: ((text: string) => void) | undefined;
}) {
  const onCheck = onChange && ((line: number) => onChange(toggleCheck(text, line)));
  return (
    <div className={cn('rich-text', className)}>
      {readNote(text, true).blocks.map((block, index) => blockOf(block, index, onCheck))}
    </div>
  );
}
