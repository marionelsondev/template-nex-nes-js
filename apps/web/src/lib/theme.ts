import { lightPalette, palette } from '@app/ui-tokens';

type Theme = 'light' | 'auto' | 'dark';

export const THEME_KEY = 'app.theme';

/**
 * The bars of the device have the color of the page. The document already has the two of the system;
 * a theme chosen by hand puts its own before them, and the first one is what counts. It also runs
 * inside `themeScript`: nothing from outside, except what it receives.
 */
function paintBars(theme: string | null, colors: Record<string, string>, id: string) {
  document.getElementById(id)?.remove();
  const color = theme && colors[theme];
  if (!color) return;
  const meta = document.createElement('meta');
  meta.id = id;
  meta.name = 'theme-color';
  // In lower case React does not take it for one of the two it wrote, which have the same color.
  meta.content = color.toLowerCase();
  document.head.prepend(meta);
}
const BAR_COLORS = { light: lightPalette.surfaceCanvas, dark: palette.surfaceCanvas };
const BARS_ID = 'chosen-theme-color';

// Run in the initial HTML before painting. Without preference, CSS follows the system.
export const themeScript = `try {
  const theme = localStorage.getItem('${THEME_KEY}');
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
  (${paintBars.toString()})(theme, ${JSON.stringify(BAR_COLORS)}, '${BARS_ID}');
} catch {}`;

/**
 * A page that only the browser draws ("not found", an error) has no initial HTML of its own, and the
 * script above does not run there.
 */
export function restoreTheme() {
  try {
    const theme = localStorage.getItem(THEME_KEY);
    if ((theme !== 'light' && theme !== 'dark') || currentTheme() === theme) return;
    document.documentElement.dataset.theme = theme;
    paintBars(theme, BAR_COLORS, BARS_ID);
  } catch {
    // With the storage blocked, the page follows the system.
  }
}

export function currentTheme(): Theme {
  const theme = document.documentElement.dataset.theme;
  return theme === 'light' || theme === 'dark' ? theme : 'auto';
}

let fallbackTimer: number | undefined;

// The previous image faints over the new one, including menus and dialogues on portals.
function fadeTo(next: 'light' | 'dark', update: () => void) {
  const root = document.documentElement;
  if (
    document.hidden ||
    !window.matchMedia ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    getComputedStyle(root).colorScheme === next
  ) {
    update();
    return;
  }

  if (document.startViewTransition) {
    document.startViewTransition(update);
    return;
  }

  // Browsers without View Transitions only interpolate the colors.
  root.dataset.themeFade = '';
  update();
  window.clearTimeout(fallbackTimer);
  fallbackTimer = window.setTimeout(() => delete root.dataset.themeFade, 320);
}

function applyTheme(value: string | null) {
  const manual = value === 'light' || value === 'dark' ? value : null;
  paintBars(manual, BAR_COLORS, BARS_ID);
  const system = window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  fadeTo(manual ?? system, () => {
    if (manual) document.documentElement.dataset.theme = manual;
    else delete document.documentElement.dataset.theme;
  });
}

// After the first painting, wait for the previous theme to be captured before applying the new one
// in Auto mode. Without JavaScript, the CSS query continues following the system.
export function watchSystemTheme() {
  if (!window.matchMedia) return;
  const media = window.matchMedia('(prefers-color-scheme: light)');
  const root = document.documentElement;
  root.dataset.systemTheme = media.matches ? 'light' : 'dark';
  function change() {
    const next = media.matches ? 'light' : 'dark';
    const update = () => {
      root.dataset.systemTheme = next;
    };
    if (currentTheme() === 'auto') fadeTo(next, update);
    else update();
  }
  media.addEventListener('change', change);
  return () => {
    media.removeEventListener('change', change);
    delete root.dataset.systemTheme;
  };
}

export function chooseTheme(theme: Theme) {
  applyTheme(theme);
  try {
    if (theme === 'auto') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // With the storage blocked, the choice still applies for this document.
  }
}

export function syncTheme(event: StorageEvent) {
  if (event.key === THEME_KEY || event.key === null) applyTheme(event.newValue);
}

export function subscribeTheme(listener: () => void) {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, {
    attributeFilter: ['data-theme', 'data-system-theme'],
  });
  return () => observer.disconnect();
}
