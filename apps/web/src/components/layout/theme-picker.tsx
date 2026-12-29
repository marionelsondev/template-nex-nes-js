'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import { useId, useSyncExternalStore } from 'react';
import { chooseTheme, currentTheme, subscribeTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

const options = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'auto', label: 'Auto', icon: Monitor },
  { value: 'dark', label: 'Escuro', icon: Moon },
] as const;

export function ThemePicker({ collapsed }: { collapsed: boolean }) {
  const name = useId();
  const theme = useSyncExternalStore(subscribeTheme, currentTheme, () => 'auto');

  return (
    <div
      data-sidebar-themes=""
      role="radiogroup"
      aria-label="Aparência"
      className={cn(
        'bg-surface-subtle mt-2 grid shrink-0 gap-0.5 rounded-md p-0.5',
        collapsed ? 'grid-cols-1' : 'grid-cols-3',
      )}
    >
      {options.map(({ value, label, icon: Icon }, index) => (
        <label
          key={value}
          style={{ '--theme-index': index } as React.CSSProperties}
          title={value === 'auto' ? 'Auto (seguir o sistema)' : label}
        >
          <input
            type="radio"
            name={name}
            value={value}
            checked={theme === value}
            onChange={() => chooseTheme(value)}
            className="peer absolute inset-0 size-full opacity-0"
          />
          <span className="text-ink-soft peer-hover:text-ink peer-checked:bg-surface peer-checked:text-ink peer-checked:shadow-sm peer-focus-visible:ring-ring flex h-7 items-center justify-center gap-1 rounded-sm text-xs leading-[1.4] peer-focus-visible:ring-2 peer-hover:[&_svg]:text-ink peer-checked:[&_svg]:text-ink">
            <Icon
              aria-hidden="true"
              className="text-ink-tertiary size-4 shrink-0 transition-colors duration-100"
            />
            <span className="sidebar-label truncate">{label}</span>
          </span>
        </label>
      ))}
    </div>
  );
}
