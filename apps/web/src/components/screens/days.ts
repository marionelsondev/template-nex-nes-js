import { asDate, isoOf } from '@/lib/calendar-date';

/** The day it is here, for the server to say: the browser of another time zone draws the same. */
export const todayHere = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

export function addDays(date: string, days: number): string {
  const day = asDate(date);
  day.setDate(day.getDate() + days);
  return isoOf(day);
}
export const daysBetween = (from: string, to: string) =>
  Math.round((asDate(to).getTime() - asDate(from).getTime()) / 86_400_000);

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "sábado, 26 de dezembro". */
export const longDay = (date: string) =>
  asDate(date).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

/** "Hoje", "Amanhã", "Ontem" or "22 dez". */
export function shortDay(date: string, today: string): string {
  const near = { 0: 'Hoje', 1: 'Amanhã', [-1]: 'Ontem' }[daysBetween(today, date)];
  return near ?? dayAndMonth(date);
}
/** "22 dez". */
export const dayAndMonth = (date: string) =>
  `${Number(date.slice(-2))} ${asDate(date).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}`;
