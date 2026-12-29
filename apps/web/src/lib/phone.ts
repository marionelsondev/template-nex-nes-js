import { phoneQuery } from '@app/ui-tokens';

/** Same rule of the `phone:` variant, where dialogs and menus come up from the bottom. */
const isPhone = () => window.matchMedia?.(phoneQuery).matches ?? false;

/**
 * On the telephone an open sheet takes the focus itself: in a field, the focus would bring the
 * keyboard up over it. A field with `autoFocus` already has it by then, except in a sheet opened from
 * another one, which takes the focus back: `data-autofocus` says which field it was.
 */
export function focusSheet(event: Event): void {
  if (event.defaultPrevented || !isPhone()) return;
  event.preventDefault();
  const sheet = event.currentTarget;
  if (!(sheet instanceof HTMLElement)) return;
  const field = sheet.querySelector<HTMLElement>('[data-autofocus]');
  (field ?? sheet).focus({ preventScroll: true });
}
