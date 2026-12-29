import { formatCalendarDate, formatMoney } from '@/components/fields';
import type { DateRange } from '@/mock/insights';

const oneDecimal = (value: number, least = 0) =>
  value.toLocaleString('pt-BR', { minimumFractionDigits: least, maximumFractionDigits: 1 });

export const money = (cents: number) => formatMoney({ cents, currency: 'BRL' });

/** "7,5%". Null, without anything to calculate it on: "—". */
export const formatPercent = (value: number | null) =>
  value === null ? '—' : `${oneDecimal(value)}%`;

export const formatPoints = (value: number) => `${oneDecimal(value)} p.p.`;

/** "4,0 dias". */
export const formatDays = (days: number | null) =>
  days === null ? '—' : `${oneDecimal(days, 1)} dias`;

export const formatRange = ({ from, to }: DateRange) =>
  from === to
    ? formatCalendarDate(from)
    : `${formatCalendarDate(from)} a ${formatCalendarDate(to)}`;

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
/** "out/2026". */
export const formatMonth = (day: string) =>
  `${MONTHS[Number(day.slice(5, 7)) - 1]}/${day.slice(0, 4)}`;
