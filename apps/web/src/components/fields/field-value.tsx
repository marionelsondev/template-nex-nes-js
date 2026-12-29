import { ArrowUpRight, Check, Copy, Plus, Star } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { inSentence } from '@/lib/in-sentence';
import { cn } from '@/lib/utils';
import { formatDateLayout, formatDateTime } from './dates';
import { formatMoney, formatNumber, linkText } from './format';
import type { FieldType, FieldValueProps } from './types';
import { ChoiceChip, RelationName, RelationPill } from './value-parts';
import { valueOf } from './values';

/**
 * Goes where the value points to, apart from the click that edits. It shows up with the cursor over
 * the cell (`group/field`) and for the Tab key. A table is one stop as a whole: there, Ctrl and Enter.
 */
const openStyle =
  'bg-elevated border-line-normal text-ink-tertiary hover:text-ink focus-visible:ring-ring pointer-events-auto relative ml-auto grid size-6 shrink-0 place-items-center rounded-sm border opacity-0 transition-opacity outline-none group-hover/field:opacity-100 pointer-coarse:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 pointer-coarse:size-10 pointer-coarse:border-0 pointer-coarse:bg-transparent';

/** In a table it goes over the end of the text, which keeps the whole cell. */
const overText =
  'absolute top-1/2 right-1 -translate-y-1/2 pointer-coarse:relative pointer-coarse:top-0 pointer-coarse:right-0 pointer-coarse:translate-y-0';

/** The text, and a button that copies it. */
function CopyText({
  text,
  place,
  wrong,
}: {
  text: string;
  place: FieldValueProps['place'];
  wrong: boolean;
}) {
  const copies = place !== 'card';
  return (
    <span className={cn('flex min-w-0 items-center gap-1.5', copies && 'grow')}>
      <span
        title={wrong ? `${text}\nTelefone inválido` : text}
        className={cn('truncate', wrong && 'text-state-error')}
      >
        {text}
        {wrong && <span className="sr-only"> Telefone inválido</span>}
      </span>
      {copies && (
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Copiar ${text}`}
          onClick={() => void navigator.clipboard.writeText(text)}
          className={cn(openStyle, 'active:text-state-won', place === 'table' && overText)}
        >
          <Copy aria-hidden className="size-3.5" />
        </button>
      )}
    </span>
  );
}

function More({ count, title }: { count: number; title: string }) {
  if (count <= 0) return null;
  return (
    <span title={title} className="text-ink-tertiary shrink-0 text-xs">
      +{count}
    </span>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <span role="img" aria-label={`${rating} de 5`} className="flex shrink-0 gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn('size-3.5', star <= rating ? 'text-lime fill-current' : 'text-ink-faint')}
        />
      ))}
    </span>
  );
}

function BooleanMark({ on }: { on: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <span
        aria-hidden
        className={cn(
          'grid size-4 shrink-0 place-items-center rounded-sm border',
          on ? 'border-ink bg-ink text-surface' : 'border-line-strong',
        )}
      >
        {on && <Check className="size-3 stroke-[3]!" />}
      </span>
      {on ? 'Sim' : 'Não'}
    </span>
  );
}

function content({ field, value, place }: FieldValueProps): ReactNode {
  const { type } = field;
  const choiceOf = (id: string) => field.choices?.find((choice) => choice.id === id);
  switch (type) {
    case 'text':
    case 'longText':
    case 'location':
    case 'email':
    case 'phone': {
      const text = valueOf(type, value);
      return (
        <span title={text} className="truncate">
          {text}
        </span>
      );
    }
    case 'time':
      return valueOf(type, value).slice(0, 5);
    case 'link': {
      const link = valueOf(type, value);
      return (
        <>
          <span title={link} className={cn('truncate', place === 'panel' && 'text-primary')}>
            {linkText(link)}
          </span>
          {place !== 'card' && /^https?:\/\//i.test(link) && (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              tabIndex={place === 'table' ? -1 : undefined}
              aria-label={`Abrir ${linkText(link)}`}
              className={cn(openStyle, place === 'table' && overText)}
            >
              <ArrowUpRight aria-hidden className="size-3.5" />
            </a>
          )}
        </>
      );
    }
    case 'emails':
    case 'phones': {
      const all =
        type === 'emails'
          ? valueOf(type, value).map((item) => ({ ...item, text: item.email }))
          : valueOf(type, value).map((item) => ({ ...item, text: item.value }));
      const main = all.find((item) => item.isPrimary) ?? all[0];
      const shown = place === 'panel' ? all : all.filter((item) => item === main);
      return (
        <>
          {shown.map((item, index) => (
            <CopyText
              key={index}
              text={item.text}
              place={place}
              wrong={'isValid' in item && item.isValid === false}
            />
          ))}
          <More count={all.length - shown.length} title={all.map(({ text }) => text).join('\n')} />
        </>
      );
    }
    case 'choice': {
      const choice = choiceOf(valueOf(type, value));
      return choice && <ChoiceChip choice={choice} />;
    }
    case 'choices':
      return valueOf(type, value).map((id) => {
        const choice = choiceOf(id);
        return choice && <ChoiceChip key={id} choice={choice} />;
      });
    case 'money': {
      const text = formatMoney(valueOf(type, value));
      return (
        <span title={text} className="truncate">
          {text}
        </span>
      );
    }
    case 'number':
      return <span className="truncate">{formatNumber(valueOf(type, value))}</span>;
    case 'percent':
      return `${formatNumber(valueOf(type, value))}%`;
    case 'rating':
      return <Stars rating={valueOf(type, value)} />;
    case 'boolean':
      return <BooleanMark on={valueOf(type, value)} />;
    case 'date': {
      const day = valueOf(type, value);
      return <time dateTime={day}>{formatDateLayout(day, field.layout ?? 'short')}</time>;
    }
    case 'datetime': {
      const instant = valueOf(type, value);
      return (
        <time dateTime={instant} title={formatDateTime(instant)} className="truncate">
          {formatDateLayout(instant, field.layout ?? 'dateTime')}
        </time>
      );
    }
    case 'record': {
      const link = valueOf(type, value);
      return (
        <>
          {field.look === 'plain' ? (
            <RelationName link={link} />
          ) : (
            <RelationPill link={link} whole={place !== 'panel'} />
          )}
          {link.href && place !== 'card' && (
            <Link
              href={link.href}
              prefetch={false}
              tabIndex={place === 'table' ? -1 : undefined}
              aria-label={`Abrir ${link.name}`}
              className={cn(openStyle, place === 'table' && overText)}
            >
              <ArrowUpRight aria-hidden className="size-3.5" />
            </Link>
          )}
        </>
      );
    }
    case 'records': {
      return valueOf(type, value).map((link, index) => (
        <RelationPill key={index} link={link} whole={place !== 'panel'} />
      ));
    }
  }
}

const several: FieldType[] = ['choices', 'records', 'emails', 'phones'];

/** The value of a field, in one line, on every list, card and page. */
export function FieldValue(props: FieldValueProps) {
  const { field, value, place } = props;
  if (value === null || value === undefined) {
    if (place !== 'card' || field.editable === false) return null;
    return (
      <span className="text-ink-faint group-hover/field:text-ink-tertiary flex min-w-0 items-center gap-[5px] text-small transition-colors">
        <Plus aria-hidden className="size-3.5 shrink-0" />
        <span className="truncate">Adicionar {inSentence(field.label)}</span>
      </span>
    );
  }
  return (
    <span
      data-slot="field-value"
      // It scrolls with the wheel only: a browser makes a scroller a stop of the Tab key.
      tabIndex={several.includes(field.type) && place !== 'panel' ? -1 : undefined}
      className={cn(
        'text-ink-soft flex w-full min-w-0 items-center gap-1.5 overflow-hidden text-small whitespace-nowrap',
        // In the panel the line grows with several values.
        several.includes(field.type) &&
          (place === 'panel'
            ? 'flex-wrap py-[5px]'
            : 'overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'),
      )}
    >
      {content(props)}
    </span>
  );
}
