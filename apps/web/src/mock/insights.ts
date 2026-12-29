import { addDays, daysBetween } from '@/components/screens/days';
import { people } from './people';
import { stageLabels } from './projects';

/**
 * The numbers of the Insights screen. In a real product the API calculates and answers all of
 * this; here `readInsights` is in the place of the API.
 */

export type PeriodType =
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'last_30_days'
  | 'last_90_days'
  | 'custom'
  | 'since'
  | 'on';

export interface InsightsFilters {
  /** Null: the whole history. */
  period: PeriodType | null;
  /** Calendar days, of the periods that ask for them. */
  from: string;
  to: string;
  /** Null: everybody. */
  ownerId: string | null;
}

export interface DateRange {
  from: string;
  to: string;
}

export interface Variation {
  trend: 'up' | 'down' | 'flat' | 'none';
  /** Percent, or points between two percentages. Null: nothing to compare with. */
  change: number | null;
  previous: number | null;
}

export interface PeriodColumn extends DateRange {
  cents: number;
  count: number;
}

export interface FunnelStep {
  id: string;
  label: string;
  count: number;
  percentOfEntries: number | null;
  percentOfPrevious: number | null;
}

export interface OriginRow {
  name: string;
  entries: number;
  done: number;
  ratePercent: number | null;
}

export interface ReasonRow {
  name: string;
  count: number;
  percent: number;
  /** How many come in the rows before it. */
  before: number;
}

export interface StageTimeRow {
  id: string;
  name: string;
  averageDays: number | null;
  medianDays: number | null;
  passages: number;
  limitDays: number | null;
  isOverLimit: boolean;
}

export interface Insights {
  period: DateRange;
  /** Null: nothing before to compare with. */
  previous: DateRange | null;
  delivered: { cents: number; variation: Variation };
  done: { count: number; variation: Variation };
  conversion: {
    entries: number;
    done: number;
    ratePercent: number | null;
    variation: Variation;
  };
  withoutNextStep: number;
  deliveries: { groupBy: 'week' | 'month'; columns: PeriodColumn[] };
  funnel: FunnelStep[];
  origins: { rows: OriginRow[]; mostEntries: number };
  cancellations: { total: number; rows: ReasonRow[] };
  stageTimes: { rows: StageTimeRow[]; longestDays: number };
}

const DAYS = 420;
const PER_DAY = 1.6;
const origins = ['Indicação', 'Site', 'Evento', 'Parceria', 'Formulário'];
const reasons = [
  'Prazo',
  'Orçamento',
  'Mudança de prioridade',
  'Escopo indefinido',
  'Sem resposta',
];
const stages = [
  { id: 'planned', name: stageLabels.planned, days: 4, limit: 7, gives: 0.16 },
  { id: 'doing', name: stageLabels.doing, days: 11, limit: 10, gives: 0.2 },
  { id: 'review', name: stageLabels.review, days: 3, limit: null, gives: 0.08 },
] as const;

/** A project of the example. Days are counted back from today, so it never gets old. */
interface Entry {
  enteredAgo: number;
  ownerId: string;
  origin: string;
  cents: number;
  /** The stages it got to. */
  reached: number;
  passages: { stage: number; leftAgo: number; days: number }[];
  /** Null: still open. */
  end: { ago: number; reason: string | null } | null;
  hasNextStep: boolean;
}

/** Always the same numbers: the server and the browser draw the same. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

function makeEntries(): Entry[] {
  const next = random(20270);
  // The first ones of each list come up more.
  const pick = <T>(list: readonly T[]) => list[Math.floor(next() ** 1.6 * list.length)]!;
  return Array.from({ length: DAYS * PER_DAY }, (_, index): Entry => {
    const enteredAgo = Math.floor(index / PER_DAY);
    const entry: Entry = {
      enteredAgo,
      ownerId: pick(people).id,
      origin: pick(origins),
      cents: Math.round(20 + next() ** 2 * 300) * 5_000,
      reached: 0,
      passages: [],
      end: null,
      hasNextStep: next() > 0.35,
    };
    if (next() < 0.14) {
      entry.end = { ago: enteredAgo, reason: pick(reasons) };
      return entry;
    }
    let ago = enteredAgo;
    for (const [stage, { days: usual, gives }] of stages.entries()) {
      entry.reached = stage + 1;
      const days = Math.round(usual * (0.3 + next() * 1.4) * 10) / 10;
      ago -= days;
      if (ago < 0) return entry;
      const leftAgo = Math.floor(ago);
      entry.passages.push({ stage, leftAgo, days });
      if (next() < gives) {
        entry.end = { ago: leftAgo, reason: pick(reasons) };
        return entry;
      }
    }
    entry.end = { ago: Math.floor(ago), reason: null };
    return entry;
  });
}
const everyEntry = makeEntries();

const monthStart = (day: string) => `${day.slice(0, 7)}-01`;
const weekStart = (day: string) =>
  addDays(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7));

function rangeOf({ period, from, to }: InsightsFilters, today: string): DateRange {
  const lastMonth = addDays(monthStart(today), -1);
  switch (period) {
    case null:
      return { from: addDays(today, 1 - DAYS), to: today };
    case 'today':
      return { from: today, to: today };
    case 'this_week':
      return { from: weekStart(today), to: today };
    case 'this_month':
      return { from: monthStart(today), to: today };
    case 'last_month':
      return { from: monthStart(lastMonth), to: lastMonth };
    case 'last_30_days':
      return { from: addDays(today, -29), to: today };
    case 'last_90_days':
      return { from: addDays(today, -89), to: today };
    case 'on':
      return { from, to: from };
    case 'since':
      return from > today ? { from, to: from } : { from, to: today };
    case 'custom':
      return from > to ? { from: to, to: from } : { from, to };
  }
}

const rate = (part: number, whole: number) =>
  whole ? Math.round((part / whole) * 1000) / 10 : null;
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

function compare(now: number | null, before: number | null, points = false): Variation {
  if (now === null || before === null || (!points && before === 0))
    return { trend: 'none', change: null, previous: before };
  const change = Math.round((points ? now - before : ((now - before) / before) * 100) * 10) / 10;
  return { trend: change > 0 ? 'up' : change < 0 ? 'down' : 'flat', change, previous: before };
}

/** What each week or month begins with, up to the end of the period. */
function* parts({ from, to }: DateRange, groupBy: 'week' | 'month'): Generator<DateRange> {
  for (let start = from; start <= to;) {
    const next =
      groupBy === 'week'
        ? addDays(weekStart(start), 7)
        : monthStart(addDays(monthStart(start), 31));
    const end = addDays(next, -1);
    yield { from: start, to: end < to ? end : to };
    start = next;
  }
}

export function readInsights(filters: InsightsFilters, today: string): Insights {
  const asked = rangeOf(filters, today);
  const firstDay = addDays(today, 1 - DAYS);
  // Before the history there is nothing: a chart of centuries would only have empty columns.
  const period = { from: asked.from < firstDay ? firstDay : asked.from, to: asked.to };
  const length = daysBetween(period.from, period.to) + 1;
  const before = { from: addDays(period.from, -length), to: addDays(period.from, -1) };
  const previous = before.from < firstDay ? null : before;

  const entries = everyEntry.filter(
    ({ ownerId }) => !filters.ownerId || ownerId === filters.ownerId,
  );
  const within = (range: DateRange) => {
    const first = daysBetween(range.from, today);
    const last = daysBetween(range.to, today);
    return (ago: number) => ago <= first && ago >= last;
  };
  const read = (range: DateRange) => {
    const has = within(range);
    const entered = entries.filter(({ enteredAgo }) => has(enteredAgo));
    const closed = entries.filter(({ end }) => end && has(end.ago));
    const done = closed.filter(({ end }) => end?.reason === null);
    const converted = entered.filter(({ end }) => end?.reason === null).length;
    return {
      entered,
      closed,
      done,
      converted,
      cents: sum(done.map(({ cents }) => cents)),
      ratePercent: rate(converted, entered.length),
    };
  };
  const now = read(period);
  const old = previous && read(previous);

  const groupBy = length <= 62 ? 'week' : 'month';
  const columns = [...parts(period, groupBy)].map((range) => {
    const has = within(range);
    const inside = now.done.filter(({ end }) => has(end!.ago));
    return { ...range, cents: sum(inside.map(({ cents }) => cents)), count: inside.length };
  });

  const counts = [
    { id: 'entry', label: 'Entradas', count: now.entered.length },
    ...stages.map(({ id, name }, index) => ({
      id,
      label: name,
      count: now.entered.filter(({ reached }) => reached > index).length,
    })),
    { id: 'done', label: 'Concluídos', count: now.converted },
  ];

  const originRows = origins
    .map((name) => {
      const from = now.entered.filter(({ origin }) => origin === name);
      const done = from.filter(({ end }) => end?.reason === null).length;
      return { name, entries: from.length, done, ratePercent: rate(done, from.length) };
    })
    .filter((row) => row.entries > 0)
    .sort((a, b) => b.entries - a.entries);

  const canceled = now.closed.filter(({ end }) => end?.reason);
  let counted = 0;
  const reasonRows = reasons
    .map((name) => ({ name, count: canceled.filter(({ end }) => end?.reason === name).length }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
    .map((row) => {
      const before = counted;
      counted += row.count;
      return { ...row, before, percent: rate(row.count, canceled.length)! };
    });

  const inPeriod = within(period);
  const timeRows = stages.map(({ id, name, limit }, stage) => {
    const days = entries
      .flatMap(({ passages }) => passages)
      .filter((passage) => passage.stage === stage && inPeriod(passage.leftAgo))
      .map((passage) => passage.days)
      .sort((a, b) => a - b);
    const middle = days.length / 2;
    const averageDays = days.length ? sum(days) / days.length : null;
    return {
      id,
      name,
      averageDays,
      medianDays: days.length
        ? (days[Math.ceil(middle) - 1]! + days[Math.floor(middle)]!) / 2
        : null,
      passages: days.length,
      limitDays: limit,
      isOverLimit: averageDays !== null && limit !== null && averageDays > limit,
    };
  });

  return {
    period,
    previous,
    delivered: { cents: now.cents, variation: compare(now.cents, old && old.cents) },
    done: {
      count: now.done.length,
      variation: compare(now.done.length, old && old.done.length),
    },
    conversion: {
      entries: now.entered.length,
      done: now.converted,
      ratePercent: now.ratePercent,
      variation: compare(now.ratePercent, old && old.ratePercent, true),
    },
    withoutNextStep: entries.filter(({ end, hasNextStep }) => !end && !hasNextStep).length,
    deliveries: { groupBy, columns },
    funnel: counts.map((step, index) => ({
      ...step,
      percentOfEntries: rate(step.count, now.entered.length),
      percentOfPrevious: index ? rate(step.count, counts[index - 1]!.count) : null,
    })),
    origins: { rows: originRows, mostEntries: originRows[0]?.entries ?? 0 },
    cancellations: { total: canceled.length, rows: reasonRows },
    stageTimes: {
      rows: timeRows,
      longestDays: Math.max(
        ...timeRows.flatMap((row) => [
          row.averageDays ?? 0,
          row.medianDays ?? 0,
          row.limitDays ?? 0,
        ]),
      ),
    },
  };
}
