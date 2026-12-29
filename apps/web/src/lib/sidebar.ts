/** Browser preference key: the collapsed side menu continues on the next visit. */
export const SIDEBAR_KEY = 'app.sidebar';
export const COLLAPSED = 'collapsed';

/** Below this the menu is only a rail of icons, and opens over the page. */
export const compactQuery = '(max-width: 640px)';

/**
 * Runs in the initial HTML before painting: the server does not know the width of the window nor the
 * choice of the person, and the menu would open and close in every visit (`data-sidebar` in
 * globals.css).
 */
export const sidebarScript = `try {
  const root = document.documentElement;
  if (matchMedia('${compactQuery}').matches) root.dataset.sidebar = 'compact';
  else if (localStorage.getItem('${SIDEBAR_KEY}') === '${COLLAPSED}') root.dataset.sidebar = '${COLLAPSED}';
} catch {}`;
