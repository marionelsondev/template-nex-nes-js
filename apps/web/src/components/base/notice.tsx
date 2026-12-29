import { CircleAlert, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type NoticeTone = 'info' | 'warning' | 'error';

const TONE_CLASS: Record<NoticeTone, string> = {
  info: 'bg-info-bg text-primary',
  warning: 'bg-state-no-task-bg text-state-no-task',
  error: 'bg-state-error-bg text-state-error',
};

const ICON: Record<NoticeTone, LucideIcon> = {
  info: Info,
  warning: TriangleAlert,
  error: CircleAlert,
};

interface NoticeProps extends Omit<ComponentProps<'div'>, 'title'> {
  /** 'info' (informative), 'warning' (attention) or 'error'. Error is announced as alert. */
  tone?: NoticeTone;
  /** Short title, optional, above text. */
  title?: ReactNode;
  /** Action button label ("Tentar de novo"). Without it, the warning has no button. */
  actionLabel?: string;
  /**
   * What the button does. Only the component is from here; the behavior is from the person who
   * uses it.
   */
  onAction?: () => void;
}

/** Strip with an icon, a text and, if you want, an action button. */
export function Notice({
  tone = 'info',
  title,
  actionLabel,
  onAction,
  className,
  children,
  ...props
}: NoticeProps) {
  const Icon = ICON[tone];

  return (
    <div
      data-slot="notice"
      data-tone={tone}
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'text-body flex flex-wrap items-center gap-x-2 gap-y-2 rounded-md px-3 py-2',
        TONE_CLASS[tone],
        className,
      )}
      {...props}
    >
      <Icon
        aria-hidden="true"
        // Beside a button, a short text is in the middle of the strip, and so is the icon.
        className={cn(
          'size-4 shrink-0',
          (title !== undefined || !actionLabel) && 'translate-y-0.5 self-start',
        )}
      />
      <div className="min-w-0 flex-1 basis-60 space-y-0.5">
        {title !== undefined ? <p className="font-semibold">{title}</p> : null}
        <div>{children}</div>
      </div>
      {actionLabel ? (
        <Button
          type="button"
          variant="outline"
          className="border-current/30 hover:bg-ink/5 hover:text-current"
          size="sm"
          onClick={onAction}
        >
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
