import { Popover } from 'radix-ui';
import type { ComponentType, KeyboardEvent, RefObject } from 'react';
import { lazyOnIdle } from '@/lib/lazy';
import { cn } from '@/lib/utils';
import { MainReachEditor } from './editors/main-reach-editor';
import { ReachListEditor } from './editors/reach-list-editor';
import { Stars } from './editors/stars';
import { TextEditor } from './editors/text-editor';
import type { EditorProps, FieldEditorProps } from './editors/types';
import { useDraft } from './editors/use-draft';
import type { FieldType } from './types';

const ChoiceEditor = lazyOnIdle(() =>
  import('./editors/choice-editor').then((module) => module.ChoiceEditor),
);
const RelationEditor = lazyOnIdle(() =>
  import('./editors/relation-editor').then((module) => module.RelationEditor),
);
const DateEditor = lazyOnIdle(() =>
  import('./editors/date-editor').then((module) => module.DateEditor),
);
const RatingEditor = ({ field, draft, onPick }: EditorProps) => (
  <Stars
    rating={typeof draft === 'number' ? draft : null}
    clearable={!field.required}
    onRate={onPick}
    className="h-9 items-center px-2.5"
  />
);

const editors: Partial<Record<FieldType, ComponentType<EditorProps>>> = {
  choice: ChoiceEditor,
  choices: ChoiceEditor,
  record: RelationEditor,
  records: RelationEditor,
  date: DateEditor,
  emails: ReachListEditor,
  phones: ReachListEditor,
  rating: RatingEditor,
};

/** The editor floats exactly over the cell. */
export function FieldEditor({
  cell,
  ...props
}: FieldEditorProps & { cell: RefObject<HTMLElement | null> }) {
  const { field, place, opening, refusal } = props;
  const reach = field.type === 'emails' || field.type === 'phones';
  // Several are kept in the record: a table, and the first one of all, are a simple text.
  const mainOnly = reach && (place !== 'panel' || !props.value);
  const isList = reach && !mainOnly;
  const { editor, finish, cancel, problemId } = useDraft(props, mainOnly);
  const Editor = mainOnly ? MainReachEditor : (editors[field.type] ?? TextEditor);

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    // The table and the card behind have their own keys.
    if (!event.ctrlKey && !event.metaKey) event.stopPropagation();
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    const target = event.target as HTMLElement;
    if (event.key === 'Enter') {
      if (target.matches('button, select') || (event.shiftKey && target.matches('textarea')))
        return;
      event.preventDefault();
      finish('stay');
    } else if (event.key === 'Tab') {
      if (isList) {
        const stops = event.currentTarget.querySelectorAll('input, select, button');
        if (target !== stops[event.shiftKey ? 0 : stops.length - 1]) return;
      }
      event.preventDefault();
      finish(event.shiftKey ? 'previous' : 'next');
    }
  }

  return (
    <Popover.Root open>
      <Popover.Anchor virtualRef={cell} />
      <Popover.Portal>
        <Popover.Content
          data-slot="field-editor"
          aria-label={field.label}
          side="bottom"
          align="start"
          sideOffset={-opening.height}
          collisionPadding={10}
          onOpenAutoFocus={(event) => {
            // The field took it already, with the cursor at the end, unless a window around it took it back.
            event.preventDefault();
            const content = event.currentTarget as HTMLElement;
            if (content.contains(document.activeElement)) return;
            (content.querySelector<HTMLElement>('input, textarea') ?? content).focus();
          }}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => {
            event.preventDefault();
            cancel();
          }}
          onInteractOutside={() => finish(null)}
          onKeyDown={onKeyDown}
          onClick={(event) => event.stopPropagation()}
          onPointerDown={(event) => event.stopPropagation()}
          className={cn(
            'animate-in fade-in-0 bg-elevated text-ink shadow-panel z-50 max-w-[min(600px,calc(100vw-20px))] overflow-hidden rounded-md outline-none duration-100 ease-out',
            place === 'panel'
              ? 'min-w-[max(var(--radix-popper-anchor-width),298px)]'
              : 'min-w-[max(var(--radix-popper-anchor-width),199px)]',
          )}
        >
          <Editor {...editor} />
          {refusal && (
            <p id={problemId} role="alert" className="text-state-error px-2.5 pt-0.5 pb-2 text-xs">
              {refusal.message}
            </p>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
