'use client';

import {
  Building2,
  CalendarDays,
  LayoutTemplate,
  Palette,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useMe } from '@/components/access-context';
import { navSections } from '@/components/layout/nav-config';
import { HomeAgenda } from './home-agenda';

const included: { title: string; text: string; href: string; icon: LucideIcon }[] = [
  {
    title: 'Login seguro',
    text: 'Senha, código por e-mail, segundo fator e controle das sessões abertas.',
    href: '/settings/security',
    icon: ShieldCheck,
  },
  {
    title: 'Organizações',
    text: 'Várias organizações por pessoa, com convites, papéis e dados separados.',
    href: '/settings/organization',
    icon: Building2,
  },
  {
    title: 'Design system',
    text: 'Cores, textos e componentes prontos, no claro e no escuro.',
    href: '/design-system',
    icon: Palette,
  },
  {
    title: 'Telas de exemplo',
    text: 'Quadro, inbox, tarefas, tabelas e gráficos para adaptar ao seu produto.',
    href: '/board',
    icon: LayoutTemplate,
  },
];

const screens = navSections[0]!.items.filter(({ href }) => href !== '/home');

/** The first screen: what this template is and what it brings, beside the day. */
export function HomeScreen({ today }: { today: string }) {
  const { user } = useMe();
  const [agenda, setAgenda] = useState(true);
  return (
    <div className="text-ink flex min-w-0 flex-col gap-2 text-[13px] lg:h-full lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col lg:min-h-0 lg:overflow-y-auto">
        <div className="flex h-14 shrink-0 items-center justify-end px-2 max-lg:h-6">
          {!agenda && (
            <button
              type="button"
              className="text-ink-soft hover:bg-surface-subtle focus-visible:ring-ring flex h-8 shrink-0 items-center gap-2 rounded-full px-3 outline-none focus-visible:ring-2"
              onClick={() => setAgenda(true)}
            >
              <CalendarDays aria-hidden="true" className="size-4" />
              Mostrar calendário
            </button>
          )}
        </div>
        <div className="mx-auto flex w-full max-w-[736px] flex-1 flex-col justify-center px-2 pb-18 max-lg:pb-8 sm:px-5">
          <h1 className="text-center text-[24px] leading-[28.8px] font-semibold text-balance">
            Vamos ao trabalho, {user.name.trim().split(/\s+/)[0]}.
          </h1>
          <p className="text-ink-soft mt-2 mb-8 text-center text-[16px] leading-[22px] text-balance">
            Este é um template pronto para começar qualquer projeto.
          </p>
          <section
            aria-labelledby="included"
            className="bg-surface-subtle shrink-0 rounded-[28px] p-1"
          >
            <h2
              id="included"
              className="text-ink-tertiary flex h-[33px] items-center px-5 text-[11px] font-medium"
            >
              O que já vem pronto
            </h2>
            <ul className="bg-surface grid gap-1 rounded-3xl p-2 sm:grid-cols-2">
              {included.map(({ title, text, href, icon: Icon }) => (
                <li key={title}>
                  <Link
                    href={href}
                    className="hover:bg-hover focus-visible:ring-ring flex h-full gap-2.5 rounded-2xl p-3 transition-colors duration-100 outline-none focus-visible:ring-2"
                  >
                    <Icon aria-hidden="true" className="text-ink-tertiary mt-px size-4 shrink-0" />
                    <span className="min-w-0">
                      <span className="block leading-[18px] font-medium">{title}</span>
                      <span className="text-ink-tertiary mt-0.5 block text-[12px] leading-[17px]">
                        {text}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <nav aria-label="Telas de exemplo" className="mt-4 flex flex-wrap justify-center gap-1.5">
            {screens.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="border-line-normal text-ink-soft hover:text-ink hover:bg-surface-sunken focus-visible:ring-ring inline-flex h-[30px] items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium outline-none focus-visible:ring-2 pointer-coarse:h-10"
              >
                <Icon aria-hidden="true" className="text-ink-tertiary size-3.5" />
                {label}
              </Link>
            ))}
          </nav>
          <p className="text-ink-tertiary mt-4 text-center text-[12px] text-balance">
            Os dados das telas são de exemplo e voltam ao início quando a página recarrega.
          </p>
        </div>
      </div>
      {agenda && <HomeAgenda today={today} onClose={() => setAgenda(false)} />}
    </div>
  );
}
