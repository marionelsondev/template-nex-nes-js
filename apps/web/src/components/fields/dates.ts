import { asDate, isoOf } from '@/lib/calendar-date';
import { fold } from '@/lib/matches';

/** Days are "YYYY-MM-DD" and have no time zone; moments are ISO 8601, in the one of the browser. */

const LOCALE = 'pt-BR';
const pad = (value: number) => String(value).padStart(2, '0');

export function isCalendarDate(text: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && isoOf(asDate(text)) === text;
}
export const todayISO = (): string => isoOf(new Date());

/** "28/12/2026". */
export function formatCalendarDate(day: string): string {
  const [, year, month, date] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day) ?? [];
  return year ? `${date}/${month}/${year}` : day;
}
/** "14:30". */
const formatTime = (moment: Date) => `${pad(moment.getHours())}:${pad(moment.getMinutes())}`;
/** "28/12/2026 14:30". */
export function formatDateTime(instant: string): string {
  const moment = new Date(instant);
  if (Number.isNaN(moment.getTime())) return instant;
  return `${formatCalendarDate(isoOf(moment))} ${formatTime(moment)}`;
}

/** The formats a date can be written in. */
export type DateLayout =
  | 'dateTime'
  | 'short'
  | 'numeric'
  | 'time'
  | 'relative'
  | 'relativeShort'
  | 'relativeDate'
  | 'numericNoYear'
  | 'shortNoYear'
  | 'long'
  | 'longNoYear'
  | 'weekdayShort'
  | 'weekday'
  | 'iso'
  | 'numericTime'
  | 'weekdayDateTime';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** The distance from now in the largest unit that fits. The days are the ones of the calendar. */
function relative(value: string, day: string, now: Date, short: boolean): string {
  const days = Math.round((asDate(day).getTime() - asDate(isoOf(now)).getTime()) / DAY);
  const minutes = value === day ? null : Math.trunc((Date.parse(value) - now.getTime()) / MINUTE);
  const [amount, unit, letter] = ((): [number, Intl.RelativeTimeFormatUnit, string] => {
    if (minutes !== null && Math.abs(minutes) < 60) return [minutes, 'minute', 'min'];
    if (minutes !== null && Math.abs(minutes) < 24 * 60)
      return [Math.trunc(minutes / 60), 'hour', 'h'];
    if (Math.abs(days) < 60) return [days, 'day', 'd'];
    if (Math.abs(days) < 365) return [Math.trunc(days / 30), 'month', 'm'];
    return [Math.trunc(days / 365), 'year', 'a'];
  })();
  if (amount === 0 && unit === 'minute') return 'agora';
  if (!short || amount === 0)
    return new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' }).format(amount, unit);
  return `${amount < 0 ? 'há' : 'em'} ${Math.abs(amount)}${letter}`;
}

/** A day or a moment in this format. A day has no time: what would write it is left out. */
export function formatDateLayout(value: string, layout: DateLayout, now = new Date()): string {
  if (Number.isNaN(Date.parse(value))) return value;
  const isMoment = /T\d{2}:\d{2}/.test(value);
  const date = isMoment ? new Date(value) : asDate(value);
  const day = isoOf(date);
  const time = isMoment ? formatTime(date) : '';
  const part = (options: Intl.DateTimeFormatOptions) =>
    date.toLocaleDateString(LOCALE, options).replace('.', '');

  const shortNoYear = `${date.getDate()} ${part({ month: 'short' })}`;
  const short = `${shortNoYear} ${date.getFullYear()}`;
  const numeric = formatCalendarDate(day);
  const long = part({ day: 'numeric', month: 'long', year: 'numeric' });
  const week = `${part({ weekday: 'short' })}, ${short}`;
  const join = (...parts: string[]) => parts.filter(Boolean).join(', ');

  switch (layout) {
    case 'dateTime':
      return join(short, time);
    case 'short':
      return short;
    case 'numeric':
      return numeric;
    case 'time':
      return time || short;
    case 'relative':
      return relative(value, day, now, false);
    case 'relativeShort':
      return relative(value, day, now, true);
    case 'relativeDate':
      return `${relative(value, day, now, false)} · ${shortNoYear}`;
    case 'numericNoYear':
      return numeric.slice(0, 5);
    case 'shortNoYear':
      return shortNoYear;
    case 'long':
      return long;
    case 'longNoYear':
      return part({ day: 'numeric', month: 'long' });
    case 'weekdayShort':
      return week;
    case 'weekday':
      return `${part({ weekday: 'long' })}, ${long}`;
    case 'iso':
      return day;
    case 'numericTime':
      return `${numeric} ${time}`.trim();
    case 'weekdayDateTime':
      return join(week, time);
  }
}

// --- Dates that follow the calendar ----------------------------------------------------------------

/** Any distance from today, as in `-45-days`. */
const DISTANCE = /^(-?\d{1,4})-(days|weeks|month)$/;

/**
 * The day of a date that follows the calendar, such as `start-month` or `-7-days`. A day comes back
 * as it is. The week starts on Monday.
 */
export function resolveDate(value: string, today = todayISO()): string {
  const now = asDate(today);
  const [year, month, date] = [now.getFullYear(), now.getMonth(), now.getDate()];
  const on = (m: number, d: number) => isoOf(new Date(year, m, d, 12));
  const monday = date - ((now.getDay() + 6) % 7);
  const quarter = month - (month % 3);
  switch (value) {
    case 'today':
      return today;
    case 'yesterday':
      return on(month, date - 1);
    case 'tomorrow':
      return on(month, date + 1);
    case 'next-monday':
      return on(month, monday + 7);
    case 'next-friday':
      return on(month, monday + 4 > date ? monday + 4 : monday + 11);
    case 'start-week':
      return on(month, monday);
    case 'start-previous-week':
      return on(month, monday - 7);
    case 'end-week':
      return on(month, monday + 6);
    case 'start-month':
      return on(month, 1);
    case 'start-previous-month':
      return on(month - 1, 1);
    case 'end-previous-month':
      return on(month, 0);
    case 'end-month':
      return on(month + 1, 0);
    case 'end-next-month':
      return on(month + 2, 0);
    case 'start-quarter':
      return on(quarter, 1);
    case 'start-previous-quarter':
      return on(quarter - 3, 1);
    case 'end-quarter':
      return on(quarter + 3, 0);
    case 'start-year':
      return on(0, 1);
    case 'end-year':
      return on(12, 0);
  }
  const [, amount, unit] = DISTANCE.exec(value) ?? [];
  if (!unit) return value;
  const count = Number(amount);
  if (unit !== 'month') return on(month, date + count * (unit === 'weeks' ? 7 : 1));
  // A shorter month stops at its last day.
  const last = new Date(year, month + count + 1, 0).getDate();
  return on(month + count, Math.min(date, last));
}

const names: Record<string, string> = {
  today: 'Hoje',
  yesterday: 'Ontem',
  tomorrow: 'Amanhã',
  'end-next-month': 'Fim do próximo mês',
  'start-week': 'Início da semana',
  'start-previous-week': 'Início da semana anterior',
  'start-month': 'Início do mês',
  'start-previous-month': 'Início do mês anterior',
  'start-quarter': 'Início do trimestre',
  'start-previous-quarter': 'Início do trimestre anterior',
  'start-year': 'Início do ano',
  'end-week': 'Fim da semana',
  'end-month': 'Fim do mês',
  'end-previous-month': 'Fim do mês anterior',
  'end-quarter': 'Fim do trimestre',
  'end-year': 'Fim do ano',
};

/** The dates a filter offers, in the order shown. */
export const FILTER_DATES = [
  'today',
  'yesterday',
  'tomorrow',
  '2-days',
  '-2-days',
  '3-days',
  '-3-days',
  '7-days',
  '-7-days',
  '2-weeks',
  '-2-weeks',
  '3-weeks',
  '-3-weeks',
  '1-month',
  '-1-month',
  'end-next-month',
  'start-week',
  'start-previous-week',
  'start-month',
  'start-previous-month',
  'start-quarter',
  'start-previous-quarter',
  'start-year',
  'end-week',
  'end-month',
  'end-previous-month',
  'end-quarter',
  'end-year',
];

/** A date of a filter as people read it: "Início do mês", "Há 7 dias" or "28/12/2026". */
export function dateLabel(value: string): string {
  if (Object.hasOwn(names, value)) return names[value]!;
  const [, amount, unit] = DISTANCE.exec(value) ?? [];
  if (!unit) return formatCalendarDate(value);
  const text = new Intl.RelativeTimeFormat(LOCALE).format(
    Number(amount),
    unit as Intl.RelativeTimeFormatUnit,
  );
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The days chosen often when a date is given, each one already worked out. */
export function dateShortcuts(today = todayISO()): { id: string; label: string; date: string }[] {
  const all: [id: string, label: string][] = [
    ['today', 'Hoje'],
    ['tomorrow', 'Amanhã'],
    ['next-monday', 'Próxima segunda'],
    ['next-friday', 'Próxima sexta'],
    ['7-days', 'Em 7 dias'],
    ['2-weeks', 'Em 2 semanas'],
    ['3-weeks', 'Em 3 semanas'],
    ['1-month', 'Em 1 mês'],
    ['2-month', 'Em 2 meses'],
    ['3-month', 'Em 3 meses'],
    ['6-month', 'Em 6 meses'],
    ['12-month', 'Em 1 ano'],
    ['end-month', 'Fim do mês'],
    ['end-quarter', 'Fim do trimestre'],
    ['end-year', 'Fim do ano'],
  ];
  return all.map(([id, label]) => ({ id, label, date: resolveDate(id, today) }));
}

/** A day as a person types it: "25/02/2027", "25/02", "2027-02-25", "amanhã". Null: not a day. */
export function readDay(text: string, today = todayISO()): string | null {
  const typed = fold(text.trim());
  if (isCalendarDate(typed)) return typed;
  if (typed === 'ontem') return resolveDate('yesterday', today);
  const shortcut = dateShortcuts(today).find(({ label }) => fold(label) === typed);
  if (shortcut) return shortcut.date;
  const parts = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}|\d{2}))?$/.exec(typed);
  if (!parts) return null;
  const [, day, month, year = today.slice(0, 4)] = parts;
  const iso = `${year.length === 2 ? `20${year}` : year}-${month!.padStart(2, '0')}-${day!.padStart(2, '0')}`;
  return isCalendarDate(iso) ? iso : null;
}
