import type { PaletteName } from './palette.js';

/**
 * Mapping the shadcn/ui theme for the palette: each role (`--background`, `--primary`...) points
 * to a palette token by name, never by value.
 */
export type ThemeRole =
  | 'background'
  | 'foreground'
  | 'card'
  | 'popover'
  | 'popover-foreground'
  | 'primary'
  | 'primary-foreground'
  | 'secondary'
  | 'secondary-foreground'
  | 'muted'
  | 'muted-foreground'
  | 'border'
  | 'input'
  | 'ring'
  | 'sidebar'
  | 'sidebar-foreground'
  | 'sidebar-primary'
  | 'sidebar-primary-foreground'
  | 'sidebar-ring';

/** Papers of the theme pointing to a palette token (or the "late" state, in `destructive`). */
export const themeRoles: Record<ThemeRole, PaletteName> = {
  background: 'surfaceCanvas',
  foreground: 'ink',
  card: 'surface',
  popover: 'elevated',
  'popover-foreground': 'ink',
  primary: 'primary',
  'primary-foreground': 'surface',
  secondary: 'surfaceSunken',
  'secondary-foreground': 'ink',
  muted: 'surfaceSunken',
  'muted-foreground': 'inkMuted',
  border: 'line',
  input: 'lineStrong',
  ring: 'support',
  sidebar: 'nav',
  'sidebar-foreground': 'inkSoft',
  'sidebar-primary': 'navActive',
  'sidebar-primary-foreground': 'ink',
  'sidebar-ring': 'support',
};
