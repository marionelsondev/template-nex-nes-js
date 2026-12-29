/** What can leave with the focus inside: a line of a list, a property, a bar about changes. */
const ITEM = 'li, [data-property], [data-leaves]';
const PART = 'section, [data-properties], [data-links]';
const RECORD = '[data-record-id], [data-property]';
const ADDS = ':is(button[data-adds], [data-adds] button):not(:disabled)';
/** What keeps the focus to itself when the part that had it leaves. */
const WINDOW = '[role=dialog], [role=alertdialog]';
/** It comes and goes by itself, over any page. */
const NOTICE = '[data-slot="toast"]';
const STOP =
  ':is(a[href], button:not(:disabled), input:not(:disabled), [tabindex="0"]):not([inert] *)';

/** Where something is, for who receives the focus when it is not there anymore. */
export interface FocusPlace {
  element: HTMLElement;
  item: Element | null;
  /** The record or the property it is about, which may be drawn again in another place. */
  record: string | null;
  /** The next lines, and then the ones before, from the closest. */
  neighbors: Element[];
  /** What the line is inside, from the closest. */
  around: Element[];
}

export function placeOf(element: HTMLElement): FocusPlace {
  const item = element.closest(ITEM);
  const lines = item?.parentElement ? [...item.parentElement.children] : [];
  const at = item ? lines.indexOf(item) : 0;
  const around: Element[] = [];
  for (let up = item?.parentElement; up?.closest(PART); up = up.parentElement) around.push(up);
  return {
    element,
    item,
    record: selectorOf(element.closest(RECORD)),
    neighbors: [...lines.slice(at + 1), ...lines.slice(0, at).reverse()],
    around,
  };
}

function selectorOf(record: Element | null): string | null {
  const name = record?.hasAttribute('data-property') ? 'data-property' : 'data-record-id';
  const id = record?.getAttribute(name);
  return id ? `[${name}="${CSS.escape(id)}"]` : null;
}

/**
 * Who has the focus after it: the element itself; the same control of its record in another place,
 * of the next line or of the one before; or the button that adds another one (`data-adds`).
 */
export function successorOf(place: FocusPlace): HTMLElement | null {
  const { element, item, record, neighbors, around } = place;
  if (element.isConnected) return element;
  // The line is still there, and knows better which of its parts comes now.
  if (!item || item.isConnected) return null;
  const again = record && document.querySelector(record);
  for (const line of again ? [again, ...neighbors] : neighbors) {
    if (!line.isConnected) continue;
    const stops = [...line.querySelectorAll<HTMLElement>(STOP)];
    const next = stops.find(({ className }) => className === element.className) ?? stops[0];
    if (next) return next;
  }
  for (const part of around) {
    const add = part.isConnected && part.querySelector<HTMLElement>(ADDS);
    if (add) return add;
  }
  return null;
}

export const focusQuietly = (element: HTMLElement) => element.focus({ preventScroll: true });

/** Nothing had the focus: the keyboard starts from the page, not from what is over it. */
export function focusPage(): void {
  const page = document.querySelector('main');
  if (!page) return;
  page.tabIndex = -1;
  page.addEventListener('blur', () => page.removeAttribute('tabindex'), { once: true });
  focusQuietly(page);
}

/**
 * One for the whole app: when the line with the focus leaves the screen, its neighbor receives it.
 * Who has a better place for it says so before, in the same moment.
 */
export function watchFocus(): () => void {
  let place: FocusPlace | null = null;
  /** The one before a notice, which gives the focus back when it leaves ("Desfazer"). */
  let before: FocusPlace | null = null;
  let frame = 0;
  const left = () => !!place && !place.element.isConnected;
  /** Nobody has it, or only the window around what left. */
  const nobody = () => !!document.activeElement?.matches(`body, ${WINDOW}`);
  function pass() {
    frame = 0;
    const notice = !!place?.element.closest(NOTICE);
    const from = notice ? before : place;
    const next = from && left() && nobody() ? successorOf(from) : null;
    if (next && !next.matches('main')) {
      if (document.activeElement?.contains(next)) focusQuietly(next);
    } else if (notice && left() && document.activeElement === document.body) focusPage();
  }
  const look = () => {
    if (!frame && left() && nobody())
      frame = requestAnimationFrame(() => (frame = requestAnimationFrame(pass)));
  };
  const observer = new MutationObserver(look);
  const onFocus = ({ target }: FocusEvent) => {
    if (left() && target instanceof HTMLElement && target.matches(WINDOW)) return look();
    if (!place?.element.closest(NOTICE)) before = place;
    place = target instanceof HTMLElement ? placeOf(target) : null;
  };
  document.addEventListener('focusin', onFocus);
  observer.observe(document.body, { childList: true, subtree: true });
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    document.removeEventListener('focusin', onFocus);
  };
}
