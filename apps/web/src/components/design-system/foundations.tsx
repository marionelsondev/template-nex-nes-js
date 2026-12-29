import {
  controlHeights,
  fontFamily,
  fontWeights,
  minViewportWidth,
  phoneTypeScale,
  radii,
  shadows,
  spacingScale,
  spacingUnit,
  typeScale,
  typeScaleNames,
  type TextStyle,
} from '@app/ui-tokens';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Copy } from './copy';
import { breakpoints, curves, durations } from './measures';
import { Ground, Labeled, Part, Section } from './parts';
import { kebab } from './tokens';

const principles = [
  [
    'Cor só por token',
    'Nenhum componente escreve um valor de cor. Trocar a marca é trocar os tokens.',
  ],
  ['Claro e escuro valem igual', 'Toda tela é feita e conferida nos dois temas.'],
  ['Camadas calmas', 'Superfície sobre fundo neutro, bordas finas e sombra só no que flutua.'],
  [
    'Uma fonte, poucos tamanhos',
    'Texto de trabalho pequeno e regular. O peso marca o que importa.',
  ],
  ['A API decide', 'A tela mostra e pergunta. Regra, permissão e segredo ficam no servidor.'],
  ['Teclado e toque', 'Tudo tem foco visível, funciona sem mouse e cabe em 390 px de largura.'],
] as const;

export function PrinciplesSection() {
  return (
    <Section
      id="principios"
      description="Este é um modelo para começar um produto. O que está nesta página é o que o código usa: os valores vêm dos tokens e os exemplos são os próprios componentes."
    >
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {principles.map(([title, text]) => (
          <li key={title} className="bg-card border-line space-y-1 rounded-lg border p-4">
            <p className="text-lead font-semibold">{title}</p>
            <p className="text-body text-ink-muted">{text}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const families = [
  {
    name: fontFamily.sans,
    className: 'font-sans',
    value: 'var(--font-sans)',
    use: 'Toda a interface',
  },
  {
    name: 'Inter',
    className: 'font-(family-name:--font-inter)',
    value: 'var(--font-inter)',
    use: 'Reserva, enquanto a principal não chega ou se ela faltar',
  },
  {
    name: 'Space Mono',
    className: 'font-mono',
    value: 'var(--font-mono)',
    use: 'Código, chaves e nomes técnicos',
  },
];
const weightNames: Record<keyof typeof fontWeights, string> = {
  regular: 'Regular: texto',
  medium: 'Médio: itens e rótulos',
  title: 'Título: nome de um registro',
  semibold: 'Seminegrito: títulos',
  bold: 'Negrito: marca e destaque',
};
const typeUses: Record<(typeof typeScaleNames)[number], string> = {
  micro: 'Nome de grupo em listas e contadores',
  overline: 'Rótulo curto de seção',
  caption: 'Legendas e cabeçalho de tabela',
  small: 'Dados de tabela',
  body: 'Texto, campos e botões',
  lead: 'Títulos de painel',
  h2: 'Título de janela e de bloco',
  h1Compact: 'Título de uma página de detalhe',
  h1: 'Título de página',
  heading: 'Título da tela de acesso em tela estreita',
  display: 'Mensagem de destaque',
};
const example = 'Projeto Aurora · R$ 3.160,00 · 28/12/2026';

export function TypographySection() {
  return (
    <Section
      id="tipografia"
      description="A fonte é servida pelo próprio app. Os números de tabelas e valores usam algarismos da mesma largura (tabular-nums)."
    >
      <Part title="Famílias">
        <div className="grid gap-3 lg:grid-cols-3">
          {families.map(({ name, className, value, use }) => (
            <Ground key={name} className="h-full space-y-3">
              <p className={`text-heading ${className}`}>{name}</p>
              <p className={`text-body wrap-anywhere ${className}`}>
                ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz ãçéíõú 0123456789
              </p>
              <div>
                <p className="text-caption text-ink-muted">{use}</p>
                <Copy text={value} className="text-caption font-mono">
                  {value}
                </Copy>
              </div>
            </Ground>
          ))}
        </div>
        <p className="text-caption text-ink-muted">
          Ordem de uso: {[fontFamily.sans, ...fontFamily.fallback].join(', ')}
        </p>
      </Part>

      <Part title="Pesos">
        <Ground className="flex flex-wrap gap-x-10 gap-y-4">
          {Object.entries(fontWeights).map(([name, weight]) => (
            <Labeled key={name} label={weightNames[name as keyof typeof fontWeights]}>
              <Copy
                text={`font-${name === 'regular' ? 'normal' : name}`}
                className="text-heading block"
                style={{ fontWeight: weight }}
              >
                Aa {weight}
              </Copy>
            </Labeled>
          ))}
        </Ground>
      </Part>

      <Part
        title="Escala"
        note="Em tela estreita as mesmas classes passam sozinhas para a escala do telefone, na coluna da direita."
      >
        <ul className="divide-line border-line bg-card divide-y rounded-lg border">
          {typeScaleNames.map((name) => {
            const style: TextStyle = typeScale[name];
            const phone = phoneTypeScale[name];
            const token = `--text-${kebab(name)}`;
            const classes = [
              `text-${kebab(name)}`,
              ...(style.tailwind ? [`text-${style.tailwind}`] : []),
            ];
            return (
              <li
                key={name}
                data-text={name}
                className="grid gap-x-6 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,1fr)_250px_200px] md:items-center"
              >
                <p
                  className="min-w-0 truncate tabular-nums"
                  style={{
                    fontSize: `var(${token})`,
                    lineHeight: `var(${token}--line-height)`,
                    fontWeight: `var(${token}--font-weight)`,
                    letterSpacing: style.letterSpacing && `var(${token}--letter-spacing)`,
                  }}
                >
                  {example}
                </p>
                <div className="text-caption">
                  <div className="flex flex-wrap gap-x-3">
                    {classes.map((one) => (
                      <Copy key={one} text={one} className="font-mono">
                        {one}
                      </Copy>
                    ))}
                  </div>
                  <p className="text-ink-muted">{typeUses[name]}</p>
                </div>
                <dl className="text-caption text-ink-muted grid grid-cols-[auto_1fr] gap-x-3 tabular-nums">
                  <dt>Computador</dt>
                  <dd>
                    {number(style.size)} / {number(style.lineHeight)} px
                  </dd>
                  <dt>Telefone</dt>
                  <dd>
                    {number(phone.size)} / {number(phone.lineHeight)} px
                  </dd>
                  <dt>Peso e letras</dt>
                  <dd>
                    {style.weight}, {number(style.letterSpacing ?? 0)} em
                  </dd>
                </dl>
              </li>
            );
          })}
        </ul>
      </Part>

      <Part
        title="Escala do telefone"
        note="Os tamanhos de tela estreita, desenhados em qualquer largura."
      >
        <Ground className="space-y-3">
          {typeScaleNames.map((name) => (
            <div key={name} className="flex min-w-0 items-baseline gap-4">
              <span className="text-caption text-ink-muted w-20 shrink-0 font-mono">
                {kebab(name)}
              </span>
              <span
                className="min-w-0 truncate"
                style={{
                  fontSize: phoneTypeScale[name].size,
                  lineHeight: `${phoneTypeScale[name].lineHeight}px`,
                  fontWeight: typeScale[name].weight,
                }}
              >
                Projeto Aurora
              </span>
              <span className="text-caption text-ink-muted ml-auto shrink-0 tabular-nums">
                {phoneTypeScale[name].size} px
              </span>
            </div>
          ))}
        </Ground>
      </Part>
    </Section>
  );
}

const number = (value: number) => value.toLocaleString('pt-BR');

const heightUses: Record<keyof typeof controlHeights, string> = {
  sm: 'Compacta: botões, filtros e itens de menu',
  md: 'Padrão: campos de formulário',
  lg: 'Destacada: botões de acesso em tela estreita',
};

export function SpacingSection() {
  return (
    <Section
      id="espacamentos"
      description={`A unidade é ${spacingUnit} px: gap-1 vale uma unidade. Estes são os espaços que a interface usa entre elementos e dentro deles.`}
    >
      <Part title="Espaços">
        <Ground className="space-y-1.5">
          {spacingScale.map((px) => (
            <Copy
              key={px}
              text={`gap-${px / spacingUnit}`}
              className="text-caption flex w-full items-center gap-4"
            >
              <span className="text-ink-muted w-12 shrink-0 tabular-nums">{px} px</span>
              <span className="w-16 shrink-0 font-mono">gap-{px / spacingUnit}</span>
              <span className="bg-primary h-3 rounded-xs" style={{ width: px }} />
            </Copy>
          ))}
        </Ground>
      </Part>
      <Part title="Alturas de controle">
        <Ground className="flex flex-wrap items-end gap-4">
          {(Object.keys(controlHeights) as (keyof typeof controlHeights)[]).map((name) => (
            <Labeled key={name} label={heightUses[name]}>
              <Copy
                text={`h-${controlHeights[name] / spacingUnit}`}
                className="border-line-normal text-body flex w-52 items-center justify-between gap-3 rounded-md border px-3"
                style={{ height: controlHeights[name] }}
              >
                <span className="font-mono text-xs">h-{controlHeights[name] / spacingUnit}</span>
                <span className="text-ink-muted tabular-nums">{controlHeights[name]} px</span>
              </Copy>
            </Labeled>
          ))}
        </Ground>
      </Part>
    </Section>
  );
}

const radiusUses: Record<keyof typeof radii, string> = {
  xs: 'Teclas e marcas',
  cell: 'Valor de um campo',
  sm: 'Caixas e botões pequenos',
  md: 'Campos e avisos',
  row: 'Linhas e cartões pequenos',
  lg: 'Painéis e itens de menu',
  xl: 'Menu lateral e molduras',
  note: 'Cartão de uma nota',
  xxl: 'Janelas',
  pill: 'Botões, selos e filtros',
};

export function RadiiSection() {
  return (
    <Section
      id="cantos"
      description="Quanto maior a peça, maior o canto. O que está dentro tem um canto menor do que o de fora."
    >
      <Ground className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-4">
        {(Object.keys(radii) as (keyof typeof radii)[]).map((name) => (
          <Labeled key={name} label={radiusUses[name]}>
            <Copy text={`rounded-${name}`} className="block w-full space-y-1.5">
              <span
                aria-hidden="true"
                className="bg-selection border-line-strong block h-16 border"
                style={{ borderRadius: `var(--radius-${name})` }}
              />
              <span className="text-caption flex justify-between gap-1">
                <span className="font-mono">rounded-{name}</span>
                <span className="text-ink-muted tabular-nums">{radii[name]}</span>
              </span>
            </Copy>
          </Labeled>
        ))}
      </Ground>
    </Section>
  );
}

const shadowUses: Record<keyof typeof shadows, string> = {
  xs: 'Peça de um interruptor',
  sm: 'Opção ativa da aparência',
  panel: 'Menu lateral e dicas',
  popover: 'Avisos e cartão de acesso',
  dialog: 'Janelas, menus e popovers',
  drawer: 'Painel que entra pelo lado',
  tab: 'Opção ativa de um controle segmentado',
};

export function ShadowsSection() {
  return (
    <Section
      id="sombras"
      description="Só o que flutua tem sombra. O resto se separa por borda e por superfície."
    >
      <Part title="Sombras">
        <div className="bg-background border-line grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-6 rounded-xl border p-6">
          {(Object.keys(shadows) as (keyof typeof shadows)[]).map((name) => (
            <Labeled key={name} label={shadowUses[name]}>
              <Copy
                text={`shadow-${name}`}
                className="bg-elevated text-caption flex h-20 w-full items-center justify-center rounded-lg font-mono"
                style={{ boxShadow: `var(--shadow-${name})` }}
              >
                shadow-{name}
              </Copy>
            </Labeled>
          ))}
        </div>
      </Part>
      <Part
        title="Foco"
        note="Aparece só pelo teclado (focus-visible). Campos de texto escurecem a borda; o resto ganha um anel na cor de apoio."
      >
        <Ground className="flex flex-wrap gap-6">
          <Labeled label="Anel com sombra, em campos">
            <Copy
              text="shadow-focus"
              className="border-support text-caption flex h-10 w-44 items-center rounded-md border px-3 font-mono"
              style={{ boxShadow: 'var(--shadow-focus)' }}
            >
              shadow-focus
            </Copy>
          </Labeled>
          <Labeled label="Anel de botões">
            <Copy
              text="focus-visible:ring-3 focus-visible:ring-ring/50"
              name="classes do anel"
              className="border-ring ring-ring/50 text-caption rounded-pill flex h-7.5 items-center border px-3 font-mono ring-3"
            >
              ring-3 ring-ring/50
            </Copy>
          </Labeled>
          <Labeled label="Anel de itens e links">
            <Copy
              text="focus-visible:ring-2 focus-visible:ring-ring"
              name="classes do anel"
              className="ring-ring text-caption flex h-7.5 items-center rounded-lg px-3 font-mono ring-2"
            >
              ring-2 ring-ring
            </Copy>
          </Labeled>
        </Ground>
      </Part>
    </Section>
  );
}

/** The dot goes across while the line is under the cursor or has the focus. */
function Motion({
  text,
  label,
  use,
  duration,
  curve,
}: {
  text: string;
  label: string;
  use: string;
  duration: number;
  curve: string;
}) {
  return (
    <Copy
      text={text}
      className="group text-caption grid w-full grid-cols-[minmax(0,1fr)_96px] items-center gap-4 rounded-md px-2 py-1.5"
    >
      <span className="min-w-0">
        <span className="block font-mono wrap-anywhere">{label}</span>
        <span className="text-ink-muted">{use}</span>
      </span>
      <span aria-hidden="true" className="bg-surface-sunken rounded-pill h-4 p-0.5">
        <span
          className="bg-ink block size-3 rounded-full transition-transform group-hover:translate-x-20 group-focus-visible:translate-x-20 motion-reduce:transition-none"
          style={{ transitionDuration: `${duration}ms`, transitionTimingFunction: curve }}
        />
      </span>
    </Copy>
  );
}

export function MotionSection() {
  return (
    <Section
      id="movimento"
      description="Curto e só para mostrar de onde algo veio. Passe o mouse sobre uma linha para ver. Quem pede menos movimento ao sistema não vê deslocamentos."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Part title="Durações">
          <Ground className="p-2">
            {durations.map(({ ms, use }) => (
              <Motion
                key={ms}
                text={`${ms}ms`}
                label={`${ms} ms`}
                use={use}
                duration={ms}
                curve="ease-out"
              />
            ))}
          </Ground>
        </Part>
        <Part title="Curvas">
          <Ground className="p-2">
            {curves.map(({ value, use }) => (
              <Motion
                key={value}
                text={value}
                label={value}
                use={use}
                duration={500}
                curve={value}
              />
            ))}
          </Ground>
        </Part>
      </div>
    </Section>
  );
}

export function WidthsSection() {
  return (
    <Section
      id="larguras"
      description={`As telas são desenhadas para ${minViewportWidth} px ou mais e continuam funcionando em 390 px, com o menu lateral em ícones.`}
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Variante</TableHead>
            <TableHead>O que muda</TableHead>
            <TableHead>Condição</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {breakpoints.map(({ name, query, use }) => (
            <TableRow key={name}>
              <TableCell>
                <Copy text={name} className="font-mono text-xs">
                  {name}
                </Copy>
              </TableCell>
              <TableCell>{use}</TableCell>
              <TableCell className="font-mono text-xs">{query}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Section>
  );
}
