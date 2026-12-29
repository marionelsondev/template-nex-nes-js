'use client';

import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useRef, type CSSProperties } from 'react';
import { TextEditor } from '@/components/editor';
import {
  FieldCell,
  FieldIcon,
  openBeside,
  RelationName,
  type RecordField,
  type RecordRow,
  type SaveField,
} from '@/components/fields';
import { toolButton } from '@/components/fields/menu';
import { Section } from './section';

/** The width of the names of the properties. */
const names = { '--names': '140px' } as CSSProperties;

/** A record beside its list, which stays where it is and keeps answering. */
export function ListSide({
  row,
  detail,
  fields,
  onSave,
  onClose,
}: {
  row: RecordRow;
  /** Under the name. */
  detail: string | undefined;
  /** A long text is a section of its own, under the others. */
  fields: readonly RecordField[];
  onSave: SaveField;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const lines = fields.filter(({ type }) => type !== 'longText');
  const texts = fields.filter(({ type }) => type === 'longText');
  return (
    <Dialog.Root open modal={false} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          // A click in the list chooses another record, or edits it: the panel follows.
          onInteractOutside={(event) => event.preventDefault()}
          className="bg-surface text-ink shadow-popover border-line motion-safe:data-open:animate-in motion-safe:data-open:slide-in-from-right-4 fixed inset-y-1.5 right-1.5 z-40 flex w-[420px] max-w-[calc(100vw-12px)] flex-col rounded-xl border text-[13px] duration-150 outline-none"
        >
          <header className="flex h-14 shrink-0 items-center gap-2 pr-3 pl-5">
            <Dialog.Title className="min-w-0 flex-1 text-[13px]">
              <RelationName link={{ id: row.id, name: row.name, ...(detail && { detail }) }} big />
            </Dialog.Title>
            <Dialog.Close aria-label="Fechar" className={toolButton}>
              <X aria-hidden />
            </Dialog.Close>
          </header>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 pb-4">
            <Section title="Propriedades" count={lines.length}>
              <div ref={panel} style={names}>
                {lines.map((field) => (
                  <div
                    key={field.key}
                    data-property={field.key}
                    className="relative grid min-h-9 grid-cols-[var(--names)_minmax(0,1fr)] items-center rounded-row px-2 pointer-coarse:min-h-10"
                  >
                    <div className="text-ink-tertiary flex h-9 min-w-0 items-center gap-1.5 self-start pr-1 select-none pointer-coarse:h-10">
                      <FieldIcon type={field.type} className="size-4" />
                      <span title={field.label} className="truncate text-[12px] leading-4">
                        {field.label}
                      </span>
                    </div>
                    <div className="min-w-0 pl-[5px]">
                      <FieldCell
                        field={field}
                        row={row}
                        place="panel"
                        onSave={onSave}
                        onExit={(to) => openBeside(panel.current, field.key, to)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Section>
            {texts.map((field) => (
              <Section key={field.key} title={field.label}>
                <TextEditor
                  key={row.id}
                  aria-label={field.label}
                  placeholder="Escreva uma nota"
                  value={(row.values[field.key] as string | null | undefined) ?? ''}
                  onChange={(text) => void onSave(field, text)}
                  className="min-h-40 px-2 text-[13px]"
                />
              </Section>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
