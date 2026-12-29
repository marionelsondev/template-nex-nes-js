import { describe, expect, it } from 'vitest';
import type { MockEvent } from '@/mock/agenda';
import { timelineSlots } from './timeline';

const event = (start: string | null, end: string | null) =>
  ({ id: start ?? 'day', start, end }) as MockEvent;

describe('timelineSlots', () => {
  it('puts each event in its mark, with the free time before it', () => {
    const slots = timelineSlots([event('09:00', '09:30'), event('09:30', '10:00')], null);
    expect(slots).toHaveLength(12);
    expect(slots[4]!.rows.map(({ gap }) => gap)).toEqual([42, 8]);
  });

  it('puts the line of now before an event that starts now, and leaves out a whole day', () => {
    const slots = timelineSlots([event('08:00', '09:00'), event(null, null)], '08:00');
    expect(slots.flatMap(({ rows }) => rows.map((row) => row.event?.id ?? 'now'))).toEqual([
      'now',
      '08:00',
    ]);
  });
});
