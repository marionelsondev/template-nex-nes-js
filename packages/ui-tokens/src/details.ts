import { withAlpha } from './color.js';
import { lightPalette, palette } from './palette.js';

/** Small differences of the lists and of the records: what is under the cursor, faint, solid. */
export const details = {
  /** Row or cell under the cursor, and selected row. */
  hover: palette.surfaceSubtle,
  /** Highlighted item inside a menu. */
  menuActive: '#31312E',
  /** Days of another month, handles and "add" of an empty field. */
  inkFaint: '#494844',
  /** Translucent ink, for lines and fills that work over any surface. */
  tintSoft: withAlpha(palette.ink, 0.05),
  tint: withAlpha(palette.ink, 0.08),
  tintStrong: withAlpha(palette.ink, 0.11),
  /** Buttons that float over the screens of the telephone: what passes behind is only felt. */
  floating: withAlpha(palette.lineStrong, 0.84),
  /** What others say in a conversation, and what the person says. */
  balloon: palette.surfaceSunken,
  balloonOwn: palette.active,
  /** The button that deletes, and the names of what is late. */
  danger: '#EC5A72',
  dangerInk: '#FFFFFF',
  /** The trash can of the tasks that are too late. */
  trash: '#E54D2E',
  /** The bar of the selected rows, dark in both themes. */
  bar: '#111111',
  barLine: '#222222',
  barInk: palette.ink,
} as const;

export type DetailName = keyof typeof details;

export const lightDetails: Record<DetailName, string> = {
  ...details,
  danger: '#E54666',
  hover: lightPalette.surfaceCanvas,
  menuActive: lightPalette.surfaceSunken,
  inkFaint: lightPalette.lineStrong,
  floating: withAlpha(lightPalette.lineNormal, 0.84),
  balloon: lightPalette.surfaceSubtle,
  balloonOwn: lightPalette.surfaceSunken,
  tintSoft: withAlpha(lightPalette.ink, 0.04),
  tint: withAlpha(lightPalette.ink, 0.06),
  tintStrong: withAlpha(lightPalette.ink, 0.09),
};
