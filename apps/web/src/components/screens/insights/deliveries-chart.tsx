'use client';

import { colorVar } from '@app/ui-tokens';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { money } from './format';

export interface ChartColumn {
  tick: string;
  label: string;
  cents: number;
  count: number;
}

const tick = { fill: colorVar('inkMuted'), fontSize: 11 };
/** A text of a chart breaks at a common space. */
const short = (cents: number) => money(cents).replaceAll(' ', '\u00a0');
/** More points than this and their numbers would overlap. */
const LABELLED_POINTS = 8;

function Tip({ column, byCount }: { column: ChartColumn; byCount: boolean }) {
  return (
    <div className="bg-elevated border-line-normal text-ink text-small w-max min-w-40 rounded-xl border px-3 py-2.5 tabular-nums">
      <p className="text-muted-foreground mb-2">{column.label}</p>
      {!byCount ? (
        <p className="mb-1 flex items-baseline justify-between gap-4">
          <span>Orçamento entregue</span>
          <strong className="text-primary font-semibold">{money(column.cents)}</strong>
        </p>
      ) : null}
      <p className="flex items-baseline justify-between gap-4">
        <span>Projetos concluídos</span>
        <strong className="font-semibold">{column.count}</strong>
      </p>
    </div>
  );
}

/** Deliveries by week or by month: columns of an amount, or a line of how many. */
export default function DeliveriesChart({
  columns,
  mode,
}: {
  columns: ChartColumn[];
  mode: 'amount' | 'count';
}) {
  const byCount = mode === 'count';
  // Only a chart of bars marks the whole column under the pointer.
  const Chart = byCount ? ComposedChart : BarChart;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <Chart
        data={columns}
        margin={{ top: 26, right: 14, bottom: 4, left: 0 }}
        barCategoryGap="10%"
        accessibilityLayer={false}
      >
        <CartesianGrid vertical={false} stroke={colorVar('lineNormal')} strokeDasharray="3 3" />
        <XAxis
          dataKey="tick"
          scale="band"
          tickLine={false}
          tickMargin={8}
          minTickGap={12}
          axisLine={{ stroke: colorVar('lineStrong') }}
          tick={tick}
        />
        <YAxis
          width="auto"
          tickLine={false}
          axisLine={false}
          allowDecimals={false}
          tick={tick}
          tickFormatter={byCount ? String : short}
        />
        <Tooltip
          isAnimationActive={false}
          cursor={
            byCount
              ? { stroke: colorVar('lineStrong'), strokeDasharray: '3 3' }
              : { fill: colorVar('selection'), opacity: 0.6 }
          }
          content={({ payload }) => {
            const column = payload?.[0]?.payload as ChartColumn | undefined;
            return column ? <Tip column={column} byCount={byCount} /> : null;
          }}
        />
        {byCount ? (
          <Line
            dataKey="count"
            stroke={colorVar('greenDark')}
            strokeWidth={2.5}
            strokeLinejoin="round"
            dot={{ r: 3, fill: colorVar('surface'), strokeWidth: 2 }}
            isAnimationActive={false}
          >
            {columns.length <= LABELLED_POINTS ? (
              <LabelList position="top" offset={8} fontSize={11} fill={colorVar('ink')} />
            ) : null}
          </Line>
        ) : (
          <Bar
            dataKey="cents"
            fill={colorVar('primary')}
            fillOpacity={0.85}
            activeBar={{ fillOpacity: 1 }}
            maxBarSize={68}
            radius={[6, 6, 0, 0]}
            isAnimationActive={false}
          >
            <LabelList
              content={({ x, y, width, value }) =>
                // Only where the amount fits over its column.
                Number(width) >= 60 && Number(value) > 0 ? (
                  <text
                    x={Number(x) + Number(width) / 2}
                    y={Number(y) - 8}
                    textAnchor="middle"
                    fontSize={11}
                    fill={colorVar('ink')}
                  >
                    {short(Number(value))}
                  </text>
                ) : null
              }
            />
          </Bar>
        )}
      </Chart>
    </ResponsiveContainer>
  );
}
