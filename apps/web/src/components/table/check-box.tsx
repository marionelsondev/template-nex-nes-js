import { Check } from 'lucide-react';
import { SELECT_COLUMN } from './use-grid-focus';

/** The box of a row, and the one of the header. The whole cell around it answers to the click. */
export function CheckBox({
  label,
  checked,
  focusable,
  onToggle,
}: {
  label: string;
  checked: boolean;
  focusable: boolean;
  onToggle: (extend: boolean) => void;
}) {
  return (
    <label className="ml-auto grid h-full w-9 pointer-coarse:w-10 cursor-pointer place-items-center select-none">
      <input
        type="checkbox"
        data-column={SELECT_COLUMN}
        aria-label={label}
        checked={checked}
        tabIndex={focusable ? 0 : -1}
        onChange={(event) => onToggle((event.nativeEvent as MouseEvent).shiftKey)}
        className="peer border-line-normal checked:border-ink checked:bg-ink focus-visible:ring-ring col-start-1 row-start-1 size-4 appearance-none rounded-sm border outline-none focus-visible:ring-2"
      />
      <Check
        aria-hidden="true"
        strokeWidth={2.5}
        className="text-surface pointer-events-none invisible col-start-1 row-start-1 size-3 peer-checked:visible"
      />
    </label>
  );
}
