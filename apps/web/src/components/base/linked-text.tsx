import { cn } from '@/lib/utils';

/** Plain text as it was written, with its addresses ready to open. Nothing is wider than the place. */
export function LinkedText({ text, className }: { text: string; className?: string }) {
  return (
    <p className={cn('linked-text [overflow-wrap:anywhere] whitespace-pre-wrap', className)}>
      {text.split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]}])/i).map((part, index) =>
        index % 2 ? (
          <a
            key={index}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-2"
          >
            {part.length > 70 ? `${part.slice(0, 60)}…` : part}
          </a>
        ) : (
          part
        ),
      )}
    </p>
  );
}
