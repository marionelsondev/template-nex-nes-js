import type { LucideIcon } from 'lucide-react';
import Link, { useLinkStatus } from 'next/link';
import { cn } from '@/lib/utils';

export interface NavCounter {
  value: number;
  label: string;
}

interface NavItemProps {
  href: string;
  label: string;
  icon: LucideIcon;
  active?: boolean;
  counter?: NavCounter;
  /** Collapsed menu: only the icon; name goes to hint and screen reader. */
  collapsed?: boolean;
}

/** Marks the item as soon as it is clicked, while the screen does not come. */
function PendingNavigation() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span
      aria-hidden="true"
      data-slot="nav-pending"
      className="bg-sidebar-primary absolute inset-0 -z-10 rounded-lg"
    />
  ) : null;
}

/** The selection clears the caption without changing the size of the item. */
export function NavItem({
  href,
  label,
  icon: Icon,
  active = false,
  counter,
  collapsed = false,
}: NavItemProps) {
  return (
    <Link
      href={href}
      // The whole screen comes before the click.
      prefetch
      aria-current={active ? 'page' : undefined}
      title={collapsed ? label : undefined}
      className={cn(
        'text-sm font-normal focus-visible:ring-sidebar-ring relative isolate flex h-7.5 items-center gap-2 rounded-lg outline-none focus-visible:ring-2',
        'overflow-hidden px-2',
        active
          ? 'bg-sidebar-primary text-sidebar-primary-foreground'
          : 'text-sidebar-foreground hover:bg-surface-subtle hover:text-ink',
      )}
    >
      <PendingNavigation />
      <Icon
        className={cn('size-4 shrink-0', active ? 'text-ink' : 'text-ink-tertiary')}
        aria-hidden="true"
      />
      <span className={cn('sidebar-label truncate', counter && 'pr-7')}>{label}</span>
      {counter ? (
        <span
          aria-label={counter.label}
          className={cn(
            'bg-surface-sunken text-ink-soft rounded-pill inline-flex h-[18px] min-w-[18px] items-center justify-center px-1 text-[11px] leading-[18px] font-medium tabular-nums',
            'sidebar-counter absolute',
            collapsed ? 'top-0.5 right-0.5' : 'top-[calc(50%-9px)] right-2',
          )}
        >
          {counter.value}
        </span>
      ) : null}
    </Link>
  );
}
