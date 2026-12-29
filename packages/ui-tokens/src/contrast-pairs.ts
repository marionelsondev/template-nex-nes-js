import { blend } from './color.js';
import { lightPalette, palette, type PaletteName } from './palette.js';
import { lightStates, states, stateNames, stateLabels, type StateName } from './states.js';

/** Minimal WCAG AA contrast for normal text. */
export const AA_MINIMUM = 4.5;

/** A palette or state colour (`text` or `bg`). */
export type BaseColorRef = { palette: PaletteName } | { state: StateName; part: 'text' | 'bg' };

/** A base color, or a base color with ‘alpha’ opacity on a palette color (resulting opaque color). */
export type ColorRef = BaseColorRef | { tint: BaseColorRef; alpha: number; over: PaletteName };

export interface ContrastPair {
  /** Stable I.D., used in the name of the test. */
  id: string;
  /** Where the pair appears in the interface. */
  usage: string;
  text: ColorRef;
  background: ColorRef;
}

export function resolveColor(ref: ColorRef, theme: 'light' | 'dark' = 'dark'): string {
  const colors = theme === 'light' ? lightPalette : palette;
  const status = theme === 'light' ? lightStates : states;
  if ('tint' in ref) return blend(resolveColor(ref.tint, theme), colors[ref.over], ref.alpha);
  if ('state' in ref) return status[ref.state][ref.part];
  return colors[ref.palette];
}

const p = (name: PaletteName): BaseColorRef => ({ palette: name });

const SURFACES: PaletteName[] = [
  'surface',
  'surfaceSubtle',
  'surfaceCanvas',
  'elevated',
  'surfaceSunken',
  'selection',
];

const pairs: ContrastPair[] = [];

// Main, smooth and secondary text on each surface and on the selection.
for (const text of ['ink', 'inkSoft', 'inkMuted'] as const) {
  for (const surface of SURFACES) {
    pairs.push({
      id: `${text} on ${surface}`,
      usage: 'Interface text on surfaces and selections',
      text: p(text),
      background: p(surface),
    });
  }
}

// Link and primary blue text on the surfaces.
for (const surface of SURFACES) {
  pairs.push({
    id: `primary on ${surface}`,
    usage: 'Links and active item of navigation',
    text: p('primary'),
    background: p(surface),
  });
}

pairs.push(
  {
    id: 'surface on primary',
    usage: 'Primary button, current stage and sign-in panel',
    text: p('surface'),
    background: p('primary'),
  },
  {
    id: 'surface on primary at 90% (hover)',
    usage: 'Primary button under cursor',
    text: p('surface'),
    background: { tint: p('primary'), alpha: 0.9, over: 'surface' },
  },
  {
    id: 'surface on green',
    usage: 'Counters and confirmation button',
    text: p('surface'),
    background: p('green'),
  },
  {
    id: 'surface on greenDark',
    usage: 'Confirmation button under cursor',
    text: p('surface'),
    background: p('greenDark'),
  },
  {
    id: 'green on surface',
    usage: 'Green confirmation text on panel',
    text: p('green'),
    background: p('surface'),
  },
  {
    id: 'greenDark on surface',
    usage: 'Dark green text on panel',
    text: p('greenDark'),
    background: p('surface'),
  },
);

pairs.push({
  id: 'info',
  usage: 'Information notice',
  text: p('primary'),
  background: p('infoBg'),
});

// Each state: text on the stamp background itself and on the panel.
for (const name of stateNames) {
  pairs.push(
    {
      id: `${name}: text on badge background (${stateLabels[name]})`,
      usage: 'Status stamp',
      text: { state: name, part: 'text' },
      background: { state: name, part: 'bg' },
    },
    {
      id: `${name}: text on surface (${stateLabels[name]})`,
      usage: 'Status text on panel',
      text: { state: name, part: 'text' },
      background: p('surface'),
    },
  );
}

// Inverted text on the error tone and on the main text (step bar and temporary warning).
pairs.push(
  {
    id: 'surface on error (overdue, lost)',
    usage: 'Cancelled stage in the step bar',
    text: p('surface'),
    background: { state: 'error', part: 'text' },
  },
  {
    id: 'surface on ink',
    usage: 'Temporary warning (toast) and action button inside it',
    text: p('surface'),
    background: p('ink'),
  },
);

// Same pairs of text as navigation, including selection and focus.
for (const color of ['ink', 'inkSoft'] as const) {
  for (const bg of ['nav', 'navActive', 'controlRaised', 'active'] as const) {
    pairs.push({
      id: color + ' on ' + bg,
      usage: 'Navigation and controls',
      text: p(color),
      background: p(bg),
    });
  }
}

// The theme's destructive button: state of error text about 10% of itself in the panel.
pairs.push({
  id: 'destructive on destructive at 10%',
  usage: 'Shadcn/ui destructive variant',
  text: { state: 'error', part: 'text' },
  background: { tint: { state: 'error', part: 'text' }, alpha: 0.1, over: 'surface' },
});

// Status text outside the stamp: error messages, counters and gain texts on the other surfaces
// (table header, page background, lowered lines and selected items).
for (const name of ['overdue', 'today', 'future', 'noTask'] as const) {
  for (const surface of ['surfaceSubtle', 'surfaceCanvas', 'surfaceSunken', 'selection'] as const) {
    pairs.push({
      id: `${name}: text on ${surface}`,
      usage: 'Status text on table header, page background, sunken line or selected item',
      text: { state: name, part: 'text' },
      background: p(surface),
    });
  }
}

// Variations with transparency used by Tailwind classes (`/80`, `/90`, `/60`, `/50`).
pairs.push(
  {
    id: 'surface at 90% on primary (sign-in panel description)',
    usage: 'Support phrase on the blue panel of the login screen (text-primary-foreground/90)',
    text: { tint: p('surface'), alpha: 0.9, over: 'primary' },
    background: p('primary'),
  },
  {
    id: 'surface on primary at 90% (hovered badge link)',
    usage: 'Badge default seal when it is link under cursor (hover:bg-primary/90)',
    text: p('surface'),
    background: { tint: p('primary'), alpha: 0.9, over: 'surface' },
  },
  {
    id: 'error at 90% on surface (alert description)',
    usage: 'Description of the Alert component (text-destructive/90)',
    text: { tint: { state: 'error', part: 'text' }, alpha: 0.9, over: 'surface' },
    background: p('surface'),
  },
  {
    id: 'ink on surfaceSunken at 50% (hovered table row)',
    usage: 'Hovered or selected table row (hover:bg-muted/50)',
    text: p('ink'),
    background: { tint: p('surfaceSunken'), alpha: 0.5, over: 'surface' },
  },
  {
    id: 'inkMuted on surfaceSunken at 50% (hovered table row)',
    usage: 'Secondary text in table line under cursor',
    text: p('inkMuted'),
    background: { tint: p('surfaceSunken'), alpha: 0.5, over: 'surface' },
  },
  {
    id: 'ink on selection at 60% (selected row)',
    usage: 'Newly selected row (bg-selection/60)',
    text: p('ink'),
    background: { tint: p('selection'), alpha: 0.6, over: 'surface' },
  },
  {
    id: 'inkMuted on selection at 60% (selected row)',
    usage: 'Phone, date and subtitles on a newly added row',
    text: p('inkMuted'),
    background: { tint: p('selection'), alpha: 0.6, over: 'surface' },
  },
  {
    id: 'primary on selection at 60% (selected row)',
    usage: 'Name (link) on a newly added row',
    text: p('primary'),
    background: { tint: p('selection'), alpha: 0.6, over: 'surface' },
  },
);

/**
 * Text/ground pairs that the interface uses. The contrast test runs through this list and requires
 * AA in each one; a new pair in the interface enters here.
 */
export const contrastPairs: readonly ContrastPair[] = pairs;

/** The tertiary color is reserved for icons and adornments. */
export const rejectedPairs: readonly (ContrastPair & { reason: string })[] = [
  {
    id: 'inkTertiary on surfaceSubtle',
    usage: 'Subtitle on panel',
    text: p('inkTertiary'),
    background: p('surfaceSubtle'),
    reason: 'Use inkMuted for secondary text.',
  },
];
