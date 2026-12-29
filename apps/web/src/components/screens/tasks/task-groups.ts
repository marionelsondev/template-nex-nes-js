import { asDate } from '@/lib/calendar-date';
import type { MockTask } from '@/mock/tasks';
import { addDays, capital } from '../days';

interface TaskGroups {
  /** The latest first. */
  overdue: { name: string; old: boolean; items: MockTask[] }[];
  loose: MockTask[];
  /** The month of today (and the one of tomorrow) goes by day; the ones ahead are one list. */
  months: { month: string; days: { date: string; items: MockTask[] }[]; near: boolean }[];
}

const AGES = [
  { name: 'Menos de uma semana', from: -6, to: -1 },
  { name: 'Entre 1 e 2 semanas', from: -14, to: -7 },
  { name: 'Mais de 2 semanas', from: -Infinity, to: -15 },
];

const inOrder = (one: MockTask, other: MockTask) =>
  one.dueIn! - other.dueIn! || (one.time ?? '').localeCompare(other.time ?? '');

/** The tasks under the titles of the page. Today and tomorrow are there even without tasks. */
export function groupTasks(tasks: readonly MockTask[], today: string): TaskGroups {
  const dated = tasks.filter(({ dueIn }) => dueIn !== null).sort(inOrder);
  const byDay = new Map<string, MockTask[]>([
    [today, []],
    [addDays(today, 1), []],
  ]);
  for (const task of dated) {
    if (task.dueIn! < 0) continue;
    const date = addDays(today, task.dueIn!);
    byDay.set(date, [...(byDay.get(date) ?? []), task]);
  }
  const months = new Map<string, { date: string; items: MockTask[] }[]>();
  for (const date of [...byDay.keys()].sort()) {
    const month = date.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), { date, items: byDay.get(date)! }]);
  }
  const near = addDays(today, 1).slice(0, 7);
  return {
    overdue: AGES.map(({ name, from, to }) => ({
      name,
      old: from === -Infinity,
      items: dated.filter(({ dueIn }) => dueIn! >= from && dueIn! <= to),
    })).filter(({ items }) => items.length > 0),
    loose: tasks.filter(({ dueIn }) => dueIn === null),
    months: [...months].map(([month, days]) => ({ month, days, near: month <= near })),
  };
}

/** "Hoje", "Amanhã", "Ter": the number of the day is in the icon beside it. */
export function dayName(date: string, today: string): string {
  if (date === today) return 'Hoje';
  if (date === addDays(today, 1)) return 'Amanhã';
  return capital(asDate(date).toLocaleDateString('pt-BR', { weekday: 'short' }).replace(/\.$/, ''));
}

/** "Dezembro 2026". */
export function monthName(month: string): string {
  const date = asDate(month + '-01');
  return `${capital(date.toLocaleDateString('pt-BR', { month: 'long' }))} ${date.getFullYear()}`;
}
