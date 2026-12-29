import type { MockEvent } from '@/mock/agenda';

/** Each hour mark covers two hours, as tall as `SLOT_HEIGHT` when nothing happens in it. */
const SLOT_MINUTES = 120;
export const SLOT_HEIGHT = 84;
const PIXELS_PER_MINUTE = SLOT_HEIGHT / SLOT_MINUTES;
const ROW_GAP = 8;
const DAY_MINUTES = 24 * 60;

type TimelineRow = { event: MockEvent; gap: number } | { event: null; time: string; gap: number };

interface TimelineSlot {
  /** The hour of the mark: 0, 2, 4… 22. */
  hour: number;
  rows: TimelineRow[];
}

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/**
 * The day as two-hour marks with the timed events and the "now" line in order. `gap` is the free
 * time before each row, in pixels: an event that starts on the mark sits beside its label.
 */
export function timelineSlots(events: readonly MockEvent[], now: string | null): TimelineSlot[] {
  const entries: { at: number; until: number; event: MockEvent | null; time: string }[] =
    events.flatMap((event) =>
      event.start
        ? [
            {
              at: minutesOf(event.start),
              until: minutesOf(event.end ?? event.start),
              event,
              time: event.start,
            },
          ]
        : [],
    );
  if (now) entries.push({ at: minutesOf(now), until: minutesOf(now), event: null, time: now });
  // On a tie, the line comes first: the event that starts now stays below it.
  entries.sort((one, other) => one.at - other.at || Number(!!one.event) - Number(!!other.event));

  const slots: TimelineSlot[] = [];
  for (let start = 0; start < DAY_MINUTES; start += SLOT_MINUTES) {
    let cursor = start;
    const rows: TimelineRow[] = [];
    for (const { at, until, event, time } of entries) {
      if (at < start || at >= start + SLOT_MINUTES) continue;
      const free = Math.round(Math.max(0, at - cursor) * PIXELS_PER_MINUTE);
      const gap = rows.length ? Math.max(ROW_GAP, free) : free;
      rows.push(event ? { event, gap } : { event, time, gap });
      cursor = Math.max(cursor, until);
    }
    slots.push({ hour: start / 60, rows });
  }
  return slots;
}
