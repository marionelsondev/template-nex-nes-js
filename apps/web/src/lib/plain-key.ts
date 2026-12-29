const busy = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

/** Where one writes. A checkbox and a button are inputs too, and take no text. */
const TYPED =
  'textarea, select, [role="textbox"], [contenteditable]:not([contenteditable="false"]), input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="file"]):not([type="range"])';

/** The key of a shortcut of one letter, or null while the person writes or has a window open. */
export function plainKey(event: KeyboardEvent): string | null {
  if (event.defaultPrevented || event.repeat || event.isComposing) return null;
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return null;
  if (event.target instanceof Element && event.target.closest(TYPED)) return null;
  return document.querySelector(busy) ? null : event.key.toLowerCase();
}
