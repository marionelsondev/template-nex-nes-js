import { Fragment } from 'react';
import { NameAvatar } from '@/components/base/name-avatar';

/** What can be linked by "@". */
export interface Mention {
  id: string;
  name: string;
  /** Where the link goes. One of the app starts with "/". */
  href: string;
  /** A second line. */
  detail?: string;
  /** The title it goes under. The ones of a group come together. */
  group?: string;
}
/** What is offered for what was typed after the "@". */
export type FindMentions = (text: string) => readonly Mention[] | Promise<readonly Mention[]>;

export const MentionRows = ({
  id,
  choices,
  active,
  point,
  pick,
}: {
  id: string;
  choices: readonly Mention[];
  active: number;
  point: (index: number) => void;
  pick: (choice: Mention) => void;
}) => (
  <div
    role="listbox"
    id={id}
    aria-label="Menções"
    // The caret stays in the text.
    onMouseDown={(event) => event.preventDefault()}
    className="bg-surface-sunken shadow-panel rounded-row max-h-[280px] w-max max-w-[calc(100vw-16px)] min-w-[221px] overflow-y-auto overscroll-contain p-[5px] text-[13px] sm:max-w-80"
  >
    {choices.map((item, index) => (
      <Fragment key={item.id}>
        {item.group && choices[index - 1]?.group !== item.group && (
          <div className="text-ink-soft px-2.5 pt-[5.5px] pb-[4.7px] text-[10px] leading-[14px] font-semibold tracking-widest uppercase not-first:mt-[5.5px]">
            {item.group}
          </div>
        )}
        <button
          type="button"
          role="option"
          aria-selected={index === active}
          id={id + index}
          tabIndex={-1}
          onMouseMove={() => point(index)}
          onClick={() => pick(item)}
          className="aria-selected:bg-active text-ink flex min-h-[30px] w-full items-center gap-[5px] rounded-md px-2.5 py-[5px] text-left font-medium"
        >
          <NameAvatar name={item.name} className="size-5 rounded-[40%] text-[10px]" />
          <span className="relative -top-[.8px] min-w-0 leading-[16px]">
            <span className="block truncate">{item.name}</span>
            {item.detail && (
              <span className="text-ink-soft mt-[.7px] block truncate text-[11px] leading-[14.3px]">
                {item.detail}
              </span>
            )}
          </span>
        </button>
      </Fragment>
    ))}
  </div>
);
