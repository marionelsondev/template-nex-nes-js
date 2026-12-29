import {
  ArrowUpRight,
  CalendarClock,
  CircleDollarSign,
  Minus,
  Ratio,
  TrendingDown,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import type { DateRange, Insights, Variation } from '@/mock/insights';
import { formatPercent, formatPoints, formatRange, money } from './format';
import { InsightsBlock } from './insights-block';

const NUMBER =
  'block text-[clamp(23px,2.2cqi,30px)] leading-tight font-semibold tracking-tight tabular-nums [overflow-wrap:anywhere]';
const CONTEXT = 'text-caption text-muted-foreground text-pretty';

// The icon and the text say it too: the color is never the only clue.
const looks = {
  up: { icon: TrendingUp, tone: 'text-green-dark', sign: '+', words: 'Alta de' },
  down: { icon: TrendingDown, tone: 'text-state-error', sign: '−', words: 'Queda de' },
  flat: { icon: Minus, tone: 'text-muted-foreground', sign: '', words: 'Sem variação' },
  none: { icon: Minus, tone: 'text-muted-foreground', sign: '', words: 'Sem comparação' },
};

function VariationLine({
  variation: { trend, change },
  previous,
  format = formatPercent,
}: {
  variation: Variation;
  previous: DateRange;
  format?: (value: number) => string;
}) {
  const { icon: Icon, tone, sign, words } = looks[trend];
  const amount = sign && change !== null ? format(Math.abs(change)) : '';
  const text = amount ? `${words} ${amount}` : words;
  const description = trend === 'none' ? text : `${text} em relação ao período anterior`;
  return (
    <p
      title={`${description} (${formatRange(previous)})`}
      className={cn('text-small flex items-center gap-1.5', tone)}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      <span aria-hidden="true" className={cn(amount && 'font-semibold tabular-nums')}>
        {amount ? sign + amount : text}
      </span>
      <span className="sr-only">{description}</span>
    </p>
  );
}

/** The four numbers of the top. */
export function MetricBlocks({ data }: { data: Insights }) {
  const { delivered, done, conversion, previous } = data;
  return (
    <>
      <InsightsBlock title="Orçamento entregue" icon={CircleDollarSign} variant="metric">
        <strong className={NUMBER}>{money(delivered.cents)}</strong>
        {previous ? (
          <>
            <VariationLine variation={delivered.variation} previous={previous} />
            <p className={CONTEXT}>Período anterior: {money(delivered.variation.previous ?? 0)}</p>
          </>
        ) : null}
      </InsightsBlock>
      <InsightsBlock title="Projetos concluídos" icon={Trophy} variant="metric">
        <strong className={NUMBER}>{done.count}</strong>
        {previous ? (
          <>
            <VariationLine variation={done.variation} previous={previous} />
            <p className={CONTEXT}>
              Período anterior: {done.variation.previous}{' '}
              {done.variation.previous === 1 ? 'projeto' : 'projetos'}
            </p>
          </>
        ) : null}
      </InsightsBlock>
      <InsightsBlock title="Conversão de entrada em conclusão" icon={Ratio} variant="metric">
        <strong className={NUMBER}>{formatPercent(conversion.ratePercent)}</strong>
        {previous ? (
          <VariationLine
            variation={conversion.variation}
            previous={previous}
            format={formatPoints}
          />
        ) : null}
        <p className={CONTEXT}>
          {conversion.entries === 0
            ? 'Nenhuma entrada no período.'
            : `${conversion.done} de ${conversion.entries} ${conversion.entries === 1 ? 'entrada chegou' : 'entradas chegaram'} ao fim`}
        </p>
      </InsightsBlock>
      <InsightsBlock title="Projetos sem próximo passo" icon={CalendarClock} variant="metric">
        <strong className={NUMBER}>{data.withoutNextStep}</strong>
        <p className={CONTEXT}>Abertos agora, sem tarefa agendada. Não depende do período.</p>
        <Link
          href="/board"
          className="text-primary text-small inline-flex w-fit items-center gap-1 hover:underline"
        >
          Ver no quadro
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      </InsightsBlock>
    </>
  );
}
