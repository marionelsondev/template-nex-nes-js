import {
  AA_MINIMUM,
  contrastRatio,
  details,
  paletteInfo,
  paletteNames,
  resolveColor,
  stateNames,
  themeRoles,
  type ColorRef,
  type PaletteGroup,
  type PaletteName,
} from '@app/ui-tokens';
import { StateBadge } from '@/components/base/state-badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Copy } from './copy';
import { Part, Section } from './parts';
import { detailLabels, groupLabels, paletteLabels, stateUses } from './token-labels';
import { colorOf, colors, kebab, type TokenColor } from './tokens';

const surface = colorOf('surface');
const themes = [
  { key: 'light', label: 'Claro' },
  { key: 'dark', label: 'Escuro' },
] as const;

/** Ink is used as text, lines as borders, and everything else as a background. */
const classOf = (name: string) =>
  /^line/.test(name) || /-(line|border)$/.test(name)
    ? `border-${name}`
    : /^ink|-ink$/.test(name)
      ? `text-${name}`
      : `bg-${name}`;

function Hex({ label, value }: { label: string; value: string }) {
  return (
    <Copy text={value} className="text-caption text-ink-muted flex w-full justify-between gap-2">
      <span>{label}</span>
      <span className="truncate tabular-nums">{value}</span>
    </Copy>
  );
}

const grid = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,196px),1fr))] gap-3';
const card = 'bg-card border-line min-w-0 space-y-2 rounded-lg border p-3';

function ColorCard({ color, label, use }: { color: TokenColor; label: string; use: string }) {
  return (
    <div data-token={color.name} className={card}>
      <div className="border-line flex h-14 overflow-hidden rounded-md border">
        {themes.map(({ key, label: theme }) => (
          <span key={key} className="flex flex-1" style={{ backgroundColor: surface[key] }}>
            <Copy
              text={color[key]}
              aria-label={`Copiar ${color[key]}, ${label} no tema ${theme.toLowerCase()}`}
              className="flex-1 rounded-none focus-visible:ring-inset"
              style={{ backgroundColor: color[key] }}
            />
          </span>
        ))}
      </div>
      <div>
        <p className="text-body font-semibold">{label}</p>
        <p className="text-caption text-ink-muted">{use}</p>
      </div>
      <Copy text={classOf(color.name)} className="text-caption block max-w-full truncate font-mono">
        {classOf(color.name)}
      </Copy>
      <div className="space-y-0.5">
        <Hex label="Claro" value={color.light} />
        <Hex label="Escuro" value={color.dark} />
      </div>
    </div>
  );
}

const classFor = { text: 'text', bg: 'bg', line: 'border', solid: 'bg' } as const;

/** Colors that only work together: a text over its background, in the two themes. */
function PairCard({
  title,
  use,
  sample,
  parts,
}: {
  title: string;
  use?: string;
  sample: string;
  parts: { label: string; color: TokenColor; as: 'text' | 'bg' | 'line' | 'solid' }[];
}) {
  const find = (as: string) => parts.find((part) => part.as === as)?.color;
  return (
    <div className={card}>
      <div className="border-line flex h-14 overflow-hidden rounded-md border">
        {themes.map(({ key }) => (
          <span
            key={key}
            aria-hidden="true"
            className="flex flex-1 items-center justify-center gap-1.5"
            style={{ backgroundColor: surface[key] }}
          >
            <span
              className="text-caption rounded-pill flex h-6 items-center border border-transparent px-2.5 font-semibold"
              style={{
                color: find('text')![key],
                backgroundColor: find('bg')![key],
                borderColor: find('line')?.[key],
              }}
            >
              {sample}
            </span>
            {find('solid') ? (
              <span
                className="size-2.5 rounded-full"
                style={{ backgroundColor: find('solid')![key] }}
              />
            ) : null}
          </span>
        ))}
      </div>
      <div>
        <p className="text-body font-semibold">{title}</p>
        {use ? <p className="text-caption text-ink-muted">{use}</p> : null}
      </div>
      {parts.map(({ label, color, as }) => {
        const className = `${classFor[as]}-${color.name}`;
        return (
          <div key={label} data-token={color.name}>
            <Copy
              text={className}
              aria-label={`Copiar ${className}`}
              className="text-caption flex w-full justify-between gap-2"
            >
              <span>{label}</span>
              <span className="truncate font-mono">{className}</span>
            </Copy>
            <div className="text-caption text-ink-muted flex justify-between gap-2 tabular-nums">
              <Copy text={color.light}>{color.light}</Copy>
              <Copy text={color.dark} className="text-right">
                {color.dark}
              </Copy>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const isAvatar = (name: PaletteName): name is Extract<PaletteName, `avatar${string}`> =>
  name.startsWith('avatar');
const avatars = paletteNames.filter((name) => isAvatar(name) && !name.endsWith('Ink'));
const avatarNames: Record<string, string> = {
  avatarBerry: 'Framboesa',
  avatarTeal: 'Turquesa',
  avatarOlive: 'Oliva',
  avatarGreen: 'Verde',
  avatarBrown: 'Marrom',
  avatarViolet: 'Violeta',
  avatarJade: 'Jade',
  avatarRust: 'Ferrugem',
};
const toneNames: Record<string, string> = {
  slate: 'Cinza',
  blue: 'Azul',
  indigo: 'Índigo',
  purple: 'Roxo',
  yellow: 'Amarelo',
  green: 'Verde',
  pink: 'Rosa',
  orange: 'Laranja',
  red: 'Vermelho',
  cyan: 'Ciano',
};
const tones = colors.flatMap(({ name }) => /^stage-([a-z]+)$/.exec(name)?.[1] ?? []);
const shownDetails = Object.keys(details).filter((name) => name in detailLabels);

export function ColorsSection() {
  return (
    <Section
      id="cores"
      description="Tudo vem dos tokens. À esquerda o tema claro, à direita o escuro. Clique em uma cor, em um valor ou em uma classe para copiar."
    >
      {(Object.keys(groupLabels) as PaletteGroup[]).map((group) => (
        <Part key={group} title={groupLabels[group]}>
          <div className={grid}>
            {paletteNames.map((name) => {
              if (isAvatar(name) || paletteInfo[name].group !== group) return null;
              const [label, use] = paletteLabels[name];
              return <ColorCard key={name} color={colorOf(kebab(name))} label={label} use={use} />;
            })}
          </div>
        </Part>
      ))}

      <Part
        title="Estados"
        note="Cada estado tem um texto e um fundo. São sete nomes para quatro pares de cores."
      >
        <div className={grid}>
          {stateNames.map((name) => (
            <PairCard
              key={name}
              title={kebab(name)}
              use={stateUses[name]}
              sample="Estado"
              parts={[
                { label: 'Texto', color: colorOf(`state-${kebab(name)}`), as: 'text' },
                { label: 'Fundo', color: colorOf(`state-${kebab(name)}-bg`), as: 'bg' },
              ]}
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {stateNames.map((name) => (
            <StateBadge key={name} state={name} />
          ))}
        </div>
      </Part>

      <Part
        title="Detalhes"
        note="Diferenças pequenas das listas, dos menus e da barra de seleção."
      >
        <div className={grid}>
          {shownDetails.map((name) => {
            const [label, use] = detailLabels[name as keyof typeof detailLabels];
            return <ColorCard key={name} color={colorOf(kebab(name))} label={label} use={use} />;
          })}
          <ColorCard
            color={colorOf('scrim')}
            label="Véu das janelas"
            use="Escurece a página atrás de uma janela"
          />
        </div>
      </Part>

      <Part
        title="Tons de etapas e etiquetas"
        note="Dez tons, cada um com texto, fundo, linha e a cor cheia do ponto."
      >
        <div className={grid}>
          {tones.map((tone) => (
            <PairCard
              key={tone}
              title={toneNames[tone] ?? tone}
              sample="Etapa"
              parts={[
                { label: 'Texto', color: colorOf(`stage-${tone}`), as: 'text' },
                { label: 'Fundo', color: colorOf(`stage-${tone}-bg`), as: 'bg' },
                { label: 'Linha', color: colorOf(`stage-${tone}-line`), as: 'line' },
                { label: 'Cheia', color: colorOf(`stage-${tone}-solid`), as: 'solid' },
              ]}
            />
          ))}
        </div>
      </Part>

      <Part title="Pares de avatar" note="O par é escolhido pelo identificador da pessoa.">
        <div className={grid}>
          {avatars.map((name) => (
            <PairCard
              key={name}
              title={avatarNames[name] ?? name}
              sample="AB"
              parts={[
                { label: 'Letra', color: colorOf(`${kebab(name)}-ink`), as: 'text' },
                { label: 'Fundo', color: colorOf(kebab(name)), as: 'bg' },
              ]}
            />
          ))}
        </div>
      </Part>

      <Part
        title="Papéis do tema"
        note="Os nomes que os componentes base usam. Cada papel aponta para um token."
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Papel</TableHead>
              <TableHead>Token</TableHead>
              <TableHead>Claro</TableHead>
              <TableHead>Escuro</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {[
              ...Object.entries(themeRoles).map(([role, name]) => [role, kebab(name)] as const),
              ['destructive', 'state-error'] as const,
            ].map(([role, name]) => {
              const color = colorOf(name);
              return (
                <TableRow key={role}>
                  <TableCell>
                    <Copy text={`var(--${role})`} className="font-mono text-xs">
                      --{role}
                    </Copy>
                  </TableCell>
                  <TableCell>{name}</TableCell>
                  {themes.map(({ key }) => (
                    <TableCell key={key}>
                      <Copy text={color[key]} className="flex items-center gap-2 tabular-nums">
                        <span
                          aria-hidden="true"
                          className="border-line-normal size-4 rounded-xs border"
                          style={{ backgroundColor: color[key] }}
                        />
                        {color[key]}
                      </Copy>
                    </TableCell>
                  ))}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Part>
    </Section>
  );
}

const p = (name: PaletteName): ColorRef => ({ palette: name });
const pairs: [text: string, background: string, ColorRef, ColorRef][] = [
  ...(['ink', 'inkSoft', 'inkMuted', 'primary'] as const).flatMap((text) =>
    (['surface', 'surfaceCanvas', 'surfaceSubtle', 'surfaceSunken', 'elevated'] as const).map(
      (background): [string, string, ColorRef, ColorRef] => [
        paletteLabels[text][0],
        paletteLabels[background][0],
        p(text),
        p(background),
      ],
    ),
  ),
  ['Botão cheio', paletteLabels.ink[0], p('surface'), p('ink')],
  ['Aviso informativo', paletteLabels.infoBg[0], p('primary'), p('infoBg')],
  ...(['overdue', 'today', 'future', 'noTask'] as const).map(
    (state): [string, string, ColorRef, ColorRef] => [
      stateUses[state],
      'Fundo do estado',
      { state, part: 'text' },
      { state, part: 'bg' },
    ],
  ),
];
const ratioFormat = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function ContrastSection() {
  return (
    <Section
      id="contraste"
      description={`Os principais pares de texto e fundo, calculados pela fórmula da WCAG. O mínimo é ${ratioFormat.format(AA_MINIMUM)}:1 nos dois temas, e um teste dos tokens reprova o par que ficar abaixo.`}
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Texto</TableHead>
            <TableHead>Fundo</TableHead>
            <TableHead>Claro</TableHead>
            <TableHead>Escuro</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {pairs.map(([text, background, textRef, backgroundRef]) => (
            <TableRow key={`${text} ${background}`}>
              <TableCell>{text}</TableCell>
              <TableCell>{background}</TableCell>
              {themes.map(({ key }) => {
                const color = resolveColor(textRef, key);
                const backgroundColor = resolveColor(backgroundRef, key);
                return (
                  <TableCell key={key}>
                    <span className="flex items-center gap-2 tabular-nums">
                      <span
                        aria-hidden="true"
                        className="border-line rounded-xs border px-2 py-0.5 text-xs font-medium"
                        style={{ color, backgroundColor }}
                      >
                        Texto
                      </span>
                      {ratioFormat.format(contrastRatio(color, backgroundColor))}:1
                    </span>
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Section>
  );
}
