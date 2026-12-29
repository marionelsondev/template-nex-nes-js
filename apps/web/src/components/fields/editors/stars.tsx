import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

/** The five stars, each one a button. The one already chosen takes the rating away. */
export function Stars({
  rating,
  clearable,
  onRate,
  focusable = true,
  className,
}: {
  rating: number | null;
  clearable: boolean;
  onRate: (rating: number | null) => void;
  focusable?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('flex', className)}>
      {[1, 2, 3, 4, 5].map((star) => {
        const chosen = star === rating;
        return (
          <button
            key={star}
            type="button"
            tabIndex={focusable ? 0 : -1}
            autoFocus={focusable && star === (rating ?? 1)}
            aria-pressed={chosen}
            aria-label={star === 1 ? '1 estrela' : `${star} estrelas`}
            onClick={() => onRate(chosen && clearable ? null : star)}
            onKeyDown={(event) => {
              const { nextElementSibling, previousElementSibling } = event.currentTarget;
              const next =
                event.key === 'ArrowRight'
                  ? nextElementSibling
                  : event.key === 'ArrowLeft' && previousElementSibling;
              if (next instanceof HTMLElement) next.focus();
            }}
            className="focus-visible:ring-ring rounded-xs p-px outline-none focus-visible:ring-2"
          >
            <Star
              aria-hidden
              className={cn(
                'size-3.5',
                star <= (rating ?? 0) ? 'text-lime fill-current' : 'text-ink-faint',
              )}
            />
          </button>
        );
      })}
    </span>
  );
}
