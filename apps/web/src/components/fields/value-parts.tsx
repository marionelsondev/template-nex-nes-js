import type { ReactNode } from 'react';
import { NameAvatar } from '@/components/base/name-avatar';
import { cn } from '@/lib/utils';
import { formatNumber } from './format';
import { markIcons, toneClass, ToneMark } from './tones';
import type { RecordChoice, RecordRef } from './types';

/** An option, in the color of its own; one with an icon, by the icon and a plain name. */
export function ChoiceChip({ choice, children }: { choice: RecordChoice; children?: ReactNode }) {
  if (choice.icon)
    return (
      <span className="flex max-w-full min-w-0 items-center gap-1">
        <ChoiceName choice={choice} />
        {children}
      </span>
    );
  return (
    <span
      data-slot="choice-chip"
      className={cn(
        'inline-flex h-[25px] max-w-full min-w-0 shrink-0 items-center gap-1 rounded-pill border px-2 font-medium',
        toneClass(choice.color ?? 'slate'),
        choice.isActive === false && 'opacity-60',
      )}
    >
      <span className="truncate">{choice.label}</span>
      {children}
    </span>
  );
}

/** The icon of an option that has one. */
export const ChoiceMark = ({ choice: { icon, color = 'slate' } }: { choice: RecordChoice }) =>
  icon ? <ToneMark appearance={{ icon, color }} /> : null;

export function ChoiceName({
  choice,
  percent = false,
}: {
  choice: RecordChoice;
  percent?: boolean;
}) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <ChoiceMark choice={choice} />
      <span className="truncate">{choice.label}</span>
      {percent && choice.percent !== undefined && (
        <span className="text-ink-tertiary shrink-0 text-xs">{formatNumber(choice.percent)}%</span>
      )}
    </span>
  );
}

/** A record, or a person, by its picture and name. */
export function RelationName({
  link,
  big = false,
  className,
}: {
  link: RecordRef;
  big?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('flex min-w-0 items-center gap-2', className)}>
      {link.appearance ? (
        <ToneMark appearance={link.appearance} />
      ) : (
        <NameAvatar
          name={link.name}
          className={big ? 'size-7.5 rounded-row text-xs' : 'size-4 rounded-[40%] text-[8px]'}
        />
      )}
      <span className={cn('min-w-0', big && 'flex flex-col')}>
        <span className="block truncate font-medium">{link.name}</span>
        {big && link.detail && (
          <span className="text-ink-tertiary block truncate text-[11px] leading-[15px]">
            {link.detail}
          </span>
        )}
      </span>
    </span>
  );
}

/**
 * A record as a pill, in the color of its appearance. `whole`: the name is never cut, and what does
 * not fit goes out of the cell.
 */
export function RelationPill({
  link,
  whole = false,
  children,
}: {
  link: RecordRef;
  whole?: boolean;
  children?: ReactNode;
}) {
  const { appearance } = link;
  const Icon = appearance && markIcons[appearance.icon];
  return (
    <span
      data-slot="relation-pill"
      className={cn(
        'flex h-[25px] items-center gap-1 rounded-pill border pr-2 text-small',
        whole ? 'shrink-0' : 'max-w-full min-w-0',
        appearance ? cn(toneClass(appearance.color), 'pl-2') : 'border-line pl-[5px]',
      )}
    >
      {Icon ? (
        <span className="flex min-w-0 items-center gap-1.5">
          <Icon aria-hidden className="size-3.5 shrink-0" />
          <span className="truncate font-medium">{link.name}</span>
        </span>
      ) : (
        <RelationName link={link} className="gap-1.5" />
      )}
      {children}
    </span>
  );
}
