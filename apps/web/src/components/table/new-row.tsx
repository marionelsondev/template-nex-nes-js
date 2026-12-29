import { X } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { cn } from '@/lib/utils';
import type { RecordRef } from '../fields';
import { problemOf } from '../fields/problem';
import { useSimilar, SimilarRecords } from './similar-records';
import { cellStyle, pinnedName, pinnedSelect } from './table-row';
import type { SimilarSearch } from './types';
import { NAME_COLUMN } from './use-grid-focus';
import { columnWidth } from './use-widths';

/**
 * A blank row where a new record is born. While its name is typed, a panel shows who already has one
 * like it (when `similar` is given): Enter or a click uses the highlighted one, or creates. It closes
 * when the record is in the table; refused, what was typed stays with the reason.
 */
export function NewRow({
  label = 'Nome',
  columns,
  onAdd,
  similar: search,
  onClose,
}: {
  label?: string | undefined;
  columns: number;
  onAdd: (name: string) => Promise<void>;
  similar?: SimilarSearch | undefined;
  /** With the keyboard, the focus goes back to where it came from. */
  onClose: (goBack: boolean) => void;
}) {
  const cell = useRef<HTMLDivElement>(null);
  const problemId = useId();
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const searches = search !== undefined;
  const similar = useSimilar(search?.lookup);
  const { chosen, text: name } = similar;
  // Walking fast through the list does not ask for every one of them.
  const previewed = useDebouncedValue(chosen, 120);
  const panel = searches && open && !busy && name.trim() !== '';

  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await work();
      onClose(true);
    } catch (error) {
      setBusy(false);
      setOpen(true);
      setProblem(
        problemOf(
          error,
          'name',
          `Não foi possível criar ${name.trim()}. Confira a conexão e tente de novo.`,
        ),
      );
    }
  }
  const create = () => (name.trim() ? run(() => onAdd(name.trim())) : undefined);
  const pick = (record: RecordRef) => run(() => search!.onPick(record));

  async function onEnter() {
    if (!searches) return create();
    // Faster than the search: what exists is shown before anything is created.
    if (!similar.settled) return (await similar.exists()) ? undefined : create();
    return chosen ? pick(chosen) : create();
  }

  function onKeyDown(event: KeyboardEvent) {
    // The table behind has its own keys.
    event.stopPropagation();
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void onEnter();
    }
  }

  return (
    <>
      <div role="gridcell" className={cn(cellStyle, pinnedSelect, 'bg-surface z-3')}>
        <button
          type="button"
          tabIndex={-1}
          disabled={busy}
          aria-label="Desistir"
          onClick={() => onClose(true)}
          className="text-ink-soft hover:text-ink ml-auto grid h-full w-9 place-items-center"
        >
          <X aria-hidden="true" className="size-3.5" />
        </button>
      </div>
      <Popover.Root open>
        <Popover.Anchor asChild>
          <div
            ref={cell}
            role="gridcell"
            style={{ width: columnWidth(NAME_COLUMN) }}
            className={cn(cellStyle, pinnedName, 'bg-surface z-3')}
          />
        </Popover.Anchor>
        <Popover.Portal>
          <Popover.Content
            aria-label={label}
            align="start"
            sideOffset={-36}
            collisionPadding={10}
            onCloseAutoFocus={(event) => event.preventDefault()}
            onEscapeKeyDown={(event) => {
              event.preventDefault();
              if (!busy) onClose(true);
            }}
            onInteractOutside={(event) => {
              event.preventDefault();
              // What was typed stays in the row; an empty one leaves.
              if (name.trim() || busy) setOpen(false);
              else if (!cell.current?.parentElement?.contains(event.target as Node)) onClose(false);
            }}
            onKeyDown={onKeyDown}
            className={cn(
              'bg-elevated text-ink shadow-panel z-40 flex flex-col overflow-hidden rounded-lg text-[13px] outline-none data-[side=top]:flex-col-reverse',
              panel
                ? cn(
                    'h-[436px] max-h-[calc(100vh-20px)]',
                    search.preview ? 'w-[600px]' : 'w-[300px]',
                  )
                : 'w-64',
              'max-w-[calc(100vw-20px)]',
            )}
          >
            <input
              {...(searches && similar.inputProps)}
              autoFocus
              value={name}
              readOnly={busy}
              aria-busy={busy}
              aria-label={label}
              aria-invalid={problem !== null}
              aria-describedby={problem ? problemId : undefined}
              autoComplete="off"
              placeholder={searches ? 'Procurar ou criar' : label}
              onFocus={() => setOpen(true)}
              onChange={(event) => {
                similar.setText(event.target.value);
                setProblem(null);
              }}
              className={cn(
                'placeholder:text-ink-tertiary h-9 w-full shrink-0 bg-transparent px-2.5 font-medium outline-none',
                busy && 'text-ink-soft',
              )}
            />
            {problem && (
              <p id={problemId} role="alert" className="text-state-error px-2.5 pb-2 text-xs">
                {problem}
              </p>
            )}
            {panel && (
              <div className="border-line flex min-h-0 flex-1 border-y">
                <SimilarRecords
                  similar={similar}
                  title={search.title}
                  onChoose={(record) => void pick(record)}
                  onScratch={() => void create()}
                  className="min-w-0 flex-1 overflow-y-auto p-2"
                />
                {search.preview && previewed && (
                  <section
                    aria-label="Prévia"
                    className="border-line w-[300px] shrink-0 overflow-hidden border-l p-4"
                  >
                    {search.preview(previewed)}
                  </section>
                )}
              </div>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {Array.from({ length: columns - NAME_COLUMN }, (_, index) => (
        <div
          key={index}
          role="gridcell"
          style={{ width: columnWidth(index + NAME_COLUMN + 1) }}
          className={cn(cellStyle, 'bg-surface')}
        />
      ))}
    </>
  );
}
