import { Filter } from 'lucide-react';

/** Below the table, when there is nothing with these filters. */
export function EmptyResult({
  title = 'Nada com esses filtros',
  onClear,
}: {
  title?: string | undefined;
  onClear: () => void;
}) {
  return (
    <div
      role="status"
      className="flex min-h-56 flex-1 flex-col items-center justify-center gap-2 text-center"
    >
      <span className="bg-surface-subtle text-ink-tertiary grid size-8 place-items-center rounded-full">
        <Filter aria-hidden="true" className="size-4" />
      </span>
      <p className="text-ink text-base font-medium">{title}</p>
      <p className="text-ink-tertiary w-60 text-[13px]">
        Mude um filtro ou limpe todos para ver mais.
      </p>
      <button
        type="button"
        onClick={onClear}
        className="border-line-strong text-ink hover:bg-selection focus-visible:outline-ring inline-flex h-[30px] items-center justify-center rounded-full border px-2.5 text-[13px] leading-none font-medium whitespace-nowrap transition-colors focus-visible:outline-2"
      >
        Limpar filtros
      </button>
    </div>
  );
}
