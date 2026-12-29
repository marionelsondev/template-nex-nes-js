import { lightPalette, palette } from './palette.js';
import { withAlpha } from './color.js';

/**
 * Px rays from compact control to access panel. `cell` is the value of a field, `row` a line or a
 * small card, and `note` the card of a note.
 */
export const radii = {
  xs: 4,
  cell: 5,
  sm: 6,
  md: 8,
  row: 10,
  lg: 12,
  xl: 16,
  note: 20,
  xxl: 24,
  pill: 999,
} as const;

export type RadiusName = keyof typeof radii;

/**
 * Interface spacings, in px. The Tailwind unit (`--spacing`) is `spacingUnit`; the list is what
 * the prototype actually uses between elements (gaps and fills).
 */
export const spacingUnit = 4;
export const spacingScale = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 40, 48, 56] as const;

/** Interface controls heights, in px (compact, standard and highlighted). */
export const controlHeights = { sm: 30, md: 40, lg: 50 } as const;

/** Width the desktop screens are drawn for, in px. */
export const minViewportWidth = 1280;

/**
 * A telephone: a narrow window, or a low one used with the fingers (the phone lying down). It has
 * its own interface, not the desktop one squeezed.
 */
export const phoneQuery = '(max-width: 767.98px), ((pointer: coarse) and (max-height: 500px))';

export const shadows = {
  xs: '0 1px 2px rgb(0 0 0 / 22%), 0 2px 6px rgb(0 0 0 / 18%)',
  sm: '0 1px 2px rgb(0 0 0 / 35%), 0 2px 5px rgb(0 0 0 / 30%)',
  panel: '0 4px 12px rgb(0 0 0 / 36%)',
  popover: '0 8px 24px rgb(0 0 0 / 42%)',
  dialog: '0 8px 24px rgb(0 0 0 / 42%)',
  drawer: '-16px 0 40px rgb(0 0 0 / 36%)',
  /** The chosen tab. */
  tab: '0 1px 2px rgb(0 0 0 / 16%), 0 1px 4px rgb(0 0 0 / 13%)',
} as const;

export type ShadowName = keyof typeof shadows;

export const lightShadows = {
  xs: '0 1px 2px rgb(0 0 0 / 5%), 0 2px 5px rgb(0 0 0 / 8%)',
  sm: '0 1px 2px rgb(0 0 0 / 5%), 0 2px 5px rgb(0 0 0 / 8%)',
  panel: '0 4px 12px rgb(0 0 0 / 8%)',
  popover: '0 8px 24px rgb(0 0 0 / 12%)',
  dialog: '0 8px 24px rgb(0 0 0 / 12%)',
  drawer: '-16px 0 40px rgb(0 0 0 / 8%)',
  tab: shadows.tab,
} as const satisfies Record<ShadowName, string>;

/**
 * Focus ring: 3 px of the support blue 25% (the edge of the field goes to the support blue
 * itself).
 */
export const focusRing = `0 0 0 3px ${withAlpha(palette.support, 0.25)}`;

export const lightFocusRing = `0 0 0 3px ${withAlpha(lightPalette.support, 0.25)}`;
export const lightScrim = 'rgb(0 0 0 / 20%)';
export const scrim = 'rgb(0 0 0 / 70%)';
