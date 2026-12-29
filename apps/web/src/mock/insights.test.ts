import { expect, it } from 'vitest';
import { readInsights, type InsightsFilters } from './insights';

const today = '2026-12-29';
const read = (filters: Partial<InsightsFilters> = {}) =>
  readInsights({ period: 'last_30_days', from: '', to: '', ownerId: null, ...filters }, today);

it('cuts the period into weeks that add up to its totals', () => {
  const { period, previous, deliveries, done, delivered } = read();
  expect(period).toEqual({ from: '2026-11-30', to: today });
  expect(previous).toEqual({ from: '2026-10-31', to: '2026-11-29' });
  expect(deliveries.columns.map(({ from }) => from)).toEqual([
    '2026-11-30',
    '2026-12-07',
    '2026-12-14',
    '2026-12-21',
    '2026-12-28',
  ]);
  const total = (key: 'cents' | 'count') =>
    deliveries.columns.reduce((sum, column) => sum + column[key], 0);
  expect(total('count')).toBe(done.count);
  expect(total('cents')).toBe(delivered.cents);
  expect(done.count).toBeGreaterThan(0);
});

it('groups a long period by month, and has nothing to compare the whole history with', () => {
  const { deliveries, previous } = read({ period: null });
  expect(deliveries.groupBy).toBe('month');
  expect(deliveries.columns.at(-1)).toMatchObject({ from: '2026-12-01', to: today });
  expect(previous).toBeNull();
});

it('splits everything among the owners', () => {
  const all = read().done.count;
  const each = ['u1', 'u2', 'u3', 'u4'].map((ownerId) => read({ ownerId }).done.count);
  expect(each.reduce((sum, count) => sum + count, 0)).toBe(all);
});

it('takes the dates of a custom period in any order, and a period without anything', () => {
  const dates = { from: '2026-12-10', to: '2026-12-01' };
  expect(read({ period: 'custom', ...dates }).period).toEqual({ from: dates.to, to: dates.from });
  const future = read({ period: 'on', from: '2027-03-01' });
  expect(future.done.count).toBe(0);
  expect(future.conversion.ratePercent).toBeNull();
});
