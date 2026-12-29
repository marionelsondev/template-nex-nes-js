import { asDate } from '@/lib/calendar-date';
import { formatCalendarDate, formatDateTime, isCalendarDate, readDay } from './dates';
import { amountText, DEFAULT_CURRENCY, formatNumber } from './format';
import type {
  EmailValue,
  FieldSummary,
  FieldType,
  FieldValues,
  PhoneValue,
  RecordField,
  RecordRef,
  RecordRow,
  RecordValue,
} from './types';

/** The value of a field whose type is known. Whoever fills `values` keeps the pair (`FieldValues`). */
export function valueOf<T extends FieldType>(_type: T, value: RecordValue | undefined) {
  return value as FieldValues[T];
}

/** What a record has in a field. Its name is a field of the key `name`, and is out of `values`. */
export const valueIn = (row: RecordRow, { key }: Pick<RecordField, 'key'>) =>
  key === 'name' ? row.name : row.values[key];

export const canChange = (field: RecordField, row: RecordRow): boolean =>
  field.editable !== false &&
  !field.render &&
  row.locked !== true &&
  !row.locked?.includes(field.key);

/** The types with several values. Without any, their draft is an empty list. */
const lists: FieldType[] = ['choices', 'records', 'emails', 'phones'];

/**
 * What an editor starts with: the text as a person would type it, the id of a choice, a record, or
 * a list of them. Empty is null, or an empty list.
 */
export function draftOf(field: RecordField, value: RecordValue | undefined): unknown {
  const { type } = field;
  if (value === null || value === undefined) return lists.includes(type) ? [] : null;
  switch (type) {
    case 'money':
      return amountText(valueOf(type, value).cents);
    case 'number':
    case 'percent':
      return formatNumber(valueOf(type, value));
    case 'date':
      return formatCalendarDate(valueOf(type, value));
    case 'datetime':
      return formatDateTime(valueOf(type, value));
    default:
      return value;
  }
}

type Reach = { email?: string; value?: string; isPrimary: boolean }[];
const mainAt = (all: Reach) =>
  Math.max(
    all.findIndex(({ isPrimary }) => isPrimary),
    0,
  );

/** The main one of the e-mails or of the phones. */
export function mainText(draft: unknown): string {
  const main = (draft as Reach)[mainAt(draft as Reach)];
  return main?.email ?? main?.value ?? '';
}
/** The same ones with another text in the main one. Empty takes it out. */
export function withMain(type: FieldType, draft: unknown, text: string): unknown {
  const all = draft as Reach;
  const at = mainAt(all);
  if (!text.trim()) return all.toSpliced(at, 1);
  return all.toSpliced(at, 1, {
    ...(all[at] ?? { isPrimary: false }),
    [type === 'emails' ? 'email' : 'value']: text,
  });
}

/** The calculations a column of this field offers. */
export function summariesOf({ type, summaries }: RecordField): readonly FieldSummary[] {
  if (summaries) return summaries;
  switch (type) {
    case 'number':
    case 'percent':
    case 'money':
    case 'rating':
      return ['sum', 'average', 'min', 'max', 'unique', 'count'];
    case 'date':
    case 'datetime':
      return ['min', 'max', 'unique', 'count'];
    default:
      return ['unique', 'count'];
  }
}

// --- What was typed --------------------------------------------------------------------------------

/** "1.234,56" or "1234.56". Null: not a number. */
export function readNumber(text: string): number | null {
  const typed = text.replaceAll(/[\s%]|[\p{L}\p{Sc}]/gu, '');
  const grouped = /^[+-]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(typed);
  const plain = (grouped ? typed.replaceAll('.', '') : typed).replace(',', '.');
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : null;
}

/** "9:30", "09:30" or "930". Null: not a time. */
function readTime(text: string): string | null {
  const [, hour, minute = '00'] = /^(\d{1,2})(?:[:h]?(\d{2}))?h?$/.exec(text.trim()) ?? [];
  if (!hour || Number(hour) > 23 || Number(minute) > 59) return null;
  return `${hour.padStart(2, '0')}:${minute}`;
}

function readMoment(text: string): string | null {
  const [day = '', time] = text.trim().split(/,?\s+/);
  const date = readDay(day);
  const hour = readTime(time ?? '00:00');
  if (!date || !hour) return null;
  const moment = asDate(date);
  moment.setHours(Number(hour.slice(0, 2)), Number(hour.slice(3)));
  return moment.toISOString();
}

const refuse = (message: string): never => {
  throw new Error(message);
};

/** Without a main one, the first is. */
function withPrimary<T extends { isPrimary: boolean }>(all: T[]): T[] {
  const main = mainAt(all);
  return all.map((item, index) => ({ ...item, isPrimary: index === main }));
}

/**
 * The value a field keeps, from what `onSave` received. For screens that live in the memory of the
 * browser, as samples and tests: with an API, send what came and let the API read and refuse it.
 * It throws the reason a text cannot be read.
 */
export function readValue(field: RecordField, draft: unknown, before?: RecordValue): RecordValue {
  const { type } = field;
  const text = typeof draft === 'string' ? draft.trim() : '';
  const empty = draft === null || draft === '' || (Array.isArray(draft) && !draft.length);
  if (empty || (typeof draft === 'string' && !text))
    return field.required ? refuse(`Preencha ${field.label}.`) : null;
  switch (type) {
    case 'number':
    case 'percent':
      return readNumber(text) ?? refuse('Digite um número, como 1.234,56.');
    case 'money': {
      // Only the currency was changed.
      if (typeof draft === 'object') return draft as FieldValues['money'];
      const amount = readNumber(text) ?? refuse('Digite um valor, como 1.234,56.');
      const currency = before
        ? valueOf(type, before).currency
        : (field.currency ?? DEFAULT_CURRENCY);
      return { cents: Math.round(amount * 100), currency };
    }
    case 'date':
      return isCalendarDate(text)
        ? text
        : (readDay(text) ?? refuse('Digite uma data, como 25/02/2027.'));
    case 'datetime':
      return readMoment(text) ?? refuse('Digite data e hora, como 25/02/2027 09:30.');
    case 'time':
      return readTime(text) ?? refuse('Digite uma hora, como 09:30.');
    case 'link':
      return /^https?:\/\//i.test(text) ? text : `https://${text}`;
    case 'record':
      return newRef(draft as RecordRef);
    case 'records':
      return (draft as RecordRef[]).map(newRef);
    case 'emails':
      return withPrimary(draft as EmailValue[]);
    case 'phones':
      return withPrimary(draft as PhoneValue[]);
    default:
      return typeof draft === 'string' ? text : (draft as RecordValue);
  }
}
/** A record that was only named gets an id of its own. */
const newRef = (ref: RecordRef): RecordRef => (ref.id ? ref : { ...ref, id: crypto.randomUUID() });
