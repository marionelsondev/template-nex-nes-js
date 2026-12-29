import { Copy as CopyIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Copy } from './copy';
import { importLine, library, type LibraryKey } from './library';
import { sections, type SectionId } from './sections';

export function Section({
  id,
  description,
  children,
}: {
  id: SectionId;
  description: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-8 space-y-6">
      <div className="border-line space-y-1 border-b pb-3">
        <h2 id={`${id}-title`} className="text-h1">
          {sections[id].label}
        </h2>
        <p className="text-body text-ink-muted max-w-3xl">{description}</p>
      </div>
      {children}
    </section>
  );
}

/** A named part of a section. */
export function Part({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-3">
      <div className="space-y-0.5">
        <h3 className="text-lead font-semibold">{title}</h3>
        {note ? <p className="text-body text-ink-muted max-w-3xl">{note}</p> : null}
      </div>
      {children}
    </div>
  );
}

/** The ground the samples stand on. */
export function Ground({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className="bg-surface-subtle rounded-xl p-1">
      <div className={cn('bg-card min-w-0 rounded-lg p-4', className)}>{children}</div>
    </div>
  );
}

/** A component of the library: its name, when to use it, how to import it, and itself. */
export function Sample({
  of,
  className,
  children,
}: {
  of: LibraryKey;
  className?: string;
  children: ReactNode;
}) {
  const { title, use } = library[of];
  return (
    <article id={of} data-library={of} className="min-w-0 scroll-mt-8 space-y-2.5">
      <div className="space-y-0.5">
        <h3 className="text-lead font-semibold">{title}</h3>
        <p className="text-body text-ink-muted max-w-3xl">{use}</p>
      </div>
      <Copy
        text={importLine(of)}
        name="import"
        className="text-ink-muted flex max-w-full items-start gap-1.5"
      >
        <CopyIcon aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
        <code className="text-caption min-w-0 font-mono wrap-anywhere">{importLine(of)}</code>
      </Copy>
      <Ground className={className}>{children}</Ground>
    </article>
  );
}

/** One of the states or variants of a sample, with its name under it. */
export function Labeled({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn('min-w-0 space-y-1.5', className)}>
      {children}
      <p className="text-caption text-ink-muted">{label}</p>
    </div>
  );
}
