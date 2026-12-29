import { Plus } from 'lucide-react';
import { NAME_COLUMN } from './use-grid-focus';

export function AddButton({
  label = 'Adicionar',
  focusable,
  onAdd,
}: {
  label?: string | undefined;
  focusable: boolean;
  onAdd: () => void;
}) {
  return (
    <button
      type="button"
      data-column={NAME_COLUMN}
      tabIndex={focusable ? 0 : -1}
      onClick={onAdd}
      className="text-ink-tertiary hover:text-ink focus-visible:ring-ring ml-2.5 flex h-6 items-center gap-1 rounded-sm px-1.5 text-xs whitespace-nowrap outline-none focus-visible:ring-2"
    >
      <Plus aria-hidden="true" className="size-3.5" />
      {label}
    </button>
  );
}
