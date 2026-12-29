import { expect, it } from 'vitest';
import { formatDay, readDay } from './calendar-date';

it('reads a day as it is written, and nothing else', () => {
  const today = new Date(2026, 5, 1);
  expect(readDay('5/12/2027', today)).toBe('2027-12-05');
  expect(readDay(' 05-12 ', today)).toBe('2026-12-05');
  for (const text of ['31/02/2026', '5/13', 'amanhã', '']) expect(readDay(text, today)).toBeNull();
  expect(formatDay('2026-12-05')).toBe('05/12/2026');
});
