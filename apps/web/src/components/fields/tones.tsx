'use client';

import {
  Briefcase,
  Check,
  Circle,
  CircleDot,
  Columns3,
  Flag,
  Frown,
  Handshake,
  PartyPopper,
  Phone,
  Rocket,
  Send,
  Star,
  Target,
  ThumbsUp,
  X,
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import type { Appearance } from './types';

export const markIcons = {
  columns: Columns3,
  circle: Circle,
  'circle-dot': CircleDot,
  check: Check,
  x: X,
  target: Target,
  star: Star,
  flag: Flag,
  handshake: Handshake,
  phone: Phone,
  briefcase: Briefcase,
  send: Send,
  'thumbs-up': ThumbsUp,
  rocket: Rocket,
  'party-popper': PartyPopper,
  frown: Frown,
};
export type MarkIcon = keyof typeof markIcons;

const iconNames: Record<MarkIcon, string> = {
  columns: 'Colunas',
  circle: 'Círculo',
  'circle-dot': 'Ponto',
  check: 'Concluído',
  x: 'Fechar',
  target: 'Alvo',
  star: 'Estrela',
  flag: 'Bandeira',
  handshake: 'Acordo',
  phone: 'Telefone',
  briefcase: 'Pasta',
  send: 'Envio',
  'thumbs-up': 'Polegar para cima',
  rocket: 'Foguete',
  'party-popper': 'Comemoração',
  frown: 'Rosto triste',
};

const tones = {
  slate: {
    name: 'Cinza',
    tag: 'text-stage-slate bg-stage-slate-bg border-stage-slate-line',
    dot: 'bg-stage-slate-solid',
    solid: 'var(--color-stage-slate-solid)',
  },
  blue: {
    name: 'Azul',
    tag: 'text-stage-blue bg-stage-blue-bg border-stage-blue-line',
    dot: 'bg-stage-blue-solid',
    solid: 'var(--color-stage-blue-solid)',
  },
  indigo: {
    name: 'Índigo',
    tag: 'text-stage-indigo bg-stage-indigo-bg border-stage-indigo-line',
    dot: 'bg-stage-indigo-solid',
    solid: 'var(--color-stage-indigo-solid)',
  },
  green: {
    name: 'Verde',
    tag: 'text-stage-green bg-stage-green-bg border-stage-green-line',
    dot: 'bg-stage-green-solid',
    solid: 'var(--color-stage-green-solid)',
  },
  red: {
    name: 'Vermelho',
    tag: 'text-stage-red bg-stage-red-bg border-stage-red-line',
    dot: 'bg-stage-red-solid',
    solid: 'var(--color-stage-red-solid)',
  },
  orange: {
    name: 'Laranja',
    tag: 'text-stage-orange bg-stage-orange-bg border-stage-orange-line',
    dot: 'bg-stage-orange-solid',
    solid: 'var(--color-stage-orange-solid)',
  },
  yellow: {
    name: 'Amarelo',
    tag: 'text-stage-yellow bg-stage-yellow-bg border-stage-yellow-line',
    dot: 'bg-stage-yellow-solid',
    solid: 'var(--color-stage-yellow-solid)',
  },
  purple: {
    name: 'Roxo',
    tag: 'text-stage-purple bg-stage-purple-bg border-stage-purple-line',
    dot: 'bg-stage-purple-solid',
    solid: 'var(--color-stage-purple-solid)',
  },
  pink: {
    name: 'Rosa',
    tag: 'text-stage-pink bg-stage-pink-bg border-stage-pink-line',
    dot: 'bg-stage-pink-solid',
    solid: 'var(--color-stage-pink-solid)',
  },
  cyan: {
    name: 'Ciano',
    tag: 'text-stage-cyan bg-stage-cyan-bg border-stage-cyan-line',
    dot: 'bg-stage-cyan-solid',
    solid: 'var(--color-stage-cyan-solid)',
  },
};
export type Tone = keyof typeof tones;

/** A tag or a pill in the tone of a color. */
export const toneClass = (tone: Tone): string => tones[tone].tag;
/** The solid color of each one, for an icon by itself. */
export const toneTint = (tone: Tone): string => tones[tone].solid;
/** The same, as the background of a dot. */
export const toneDot = (tone: Tone): string => tones[tone].dot;
export const toneName = (tone: Tone): string => tones[tone].name;

/** The icon in a small square of its color. */
export function ToneMark({ appearance }: { appearance: Appearance }) {
  const Icon = markIcons[appearance.icon];
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-5 shrink-0 place-items-center rounded-md border',
        toneClass(appearance.color),
      )}
    >
      <Icon className="size-3.5" />
    </span>
  );
}

/** Chooses the color and the icon of something. */
export function AppearancePicker({
  name,
  value,
  onChange,
  large = false,
}: {
  /** What it is the look of, for screen readers. */
  name: string;
  value: Appearance;
  onChange: (value: Appearance) => void;
  large?: boolean;
}) {
  const Icon = markIcons[value.icon];
  return (
    <Popover>
      <PopoverTrigger
        aria-label={`Cor e ícone de ${name}`}
        className={cn(
          'grid shrink-0 place-items-center rounded-md',
          large ? 'size-8' : 'size-6',
          toneClass(value.color),
        )}
      >
        <Icon className={large ? 'size-4' : 'size-3.5'} aria-hidden />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 space-y-3 p-3">
        <div className="flex flex-wrap gap-1">
          {(Object.keys(tones) as Tone[]).map((color) => (
            <button
              key={color}
              type="button"
              aria-pressed={color === value.color}
              aria-label={toneName(color)}
              onClick={() => onChange({ ...value, color })}
              className={cn(
                'grid size-7 place-items-center rounded-full aria-pressed:ring-1',
                toneClass(color),
              )}
            >
              <span className="size-3 rounded-full bg-current" />
            </button>
          ))}
        </div>
        <div className="grid grid-cols-6 gap-1">
          {(Object.keys(markIcons) as MarkIcon[]).map((icon) => {
            const Glyph = markIcons[icon];
            return (
              <button
                key={icon}
                type="button"
                aria-pressed={icon === value.icon}
                aria-label={iconNames[icon]}
                onClick={() => onChange({ ...value, icon })}
                className="hover:bg-muted aria-pressed:bg-muted grid size-7 place-items-center rounded-md"
              >
                <Glyph className="size-4" aria-hidden />
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
