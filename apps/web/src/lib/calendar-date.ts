const pad = (n: number) => String(n).padStart(2, '0');

/** A day of the calendar (`2026-12-05`), at noon: no time zone takes it to another day. */
export const asDate = (iso: string) => new Date(iso + 'T12:00:00');

export const isoOf = (day: Date) =>
  `${String(day.getFullYear()).padStart(4, '0')}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;

/** `2026-12-05` as "05/12/2026". */
export const formatDay = (iso: string) => iso.split('-').reverse().join('/');

/** What was typed as "5/12" or "05/12/2026", as a day of the calendar. Null: it is not one. */
export function readDay(text: string, today = new Date()): string | null {
  const found = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}))?$/.exec(text.trim());
  if (!found) return null;
  const [, day, month, year = String(today.getFullYear())] = found;
  const iso = `${year}-${pad(Number(month))}-${pad(Number(day))}`;
  const date = asDate(iso);
  // The 31st of a shorter month is a day of the next one.
  return !Number.isNaN(date.getTime()) && isoOf(date) === iso ? iso : null;
}
