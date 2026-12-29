'use client';

import { House, type LucideIcon } from 'lucide-react';
import { markIcons } from '@/components/fields/tones';
import { navEntries } from '@/components/layout/nav-config';
import { Copy } from './copy';
import { iconSizes, iconStroke } from './measures';
import { Ground, Labeled, Part, Section } from './parts';

const used = [
  ...new Set<LucideIcon>([...navEntries.map(({ icon }) => icon), ...Object.values(markIcons)]),
];

export function IconsSection() {
  return (
    <Section
      id="icones"
      description={`Ícones do Lucide, com traço de ${iconStroke.toLocaleString('pt-BR')}. Herdam a cor do texto e ficam em texto terciário quando só acompanham um nome.`}
    >
      <Part title="Tamanhos">
        <Ground className="flex flex-wrap items-end gap-x-10 gap-y-4">
          {iconSizes.map(({ px, use }) => (
            <Labeled key={px} label={use}>
              <Copy text={`size-${px / 4}`} className="flex items-center gap-2">
                <House aria-hidden="true" style={{ width: px, height: px }} />
                <span className="text-caption font-mono">size-{px / 4}</span>
                <span className="text-caption text-ink-muted tabular-nums">{px} px</span>
              </Copy>
            </Labeled>
          ))}
        </Ground>
      </Part>
      <Part title="Do menu e das etapas" note="Qualquer outro ícone do Lucide pode ser usado.">
        <Ground className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2">
          {used.map((Icon) => {
            const name = Icon.displayName ?? '';
            return (
              <Copy
                key={name}
                text={`import { ${name} } from 'lucide-react';`}
                name={name}
                className="hover:bg-surface-subtle flex min-w-0 flex-col items-center gap-2 rounded-md px-1 py-3"
              >
                <Icon aria-hidden="true" className="size-4" />
                <span className="text-caption text-ink-muted max-w-full truncate">{name}</span>
              </Copy>
            );
          })}
        </Ground>
      </Part>
    </Section>
  );
}
