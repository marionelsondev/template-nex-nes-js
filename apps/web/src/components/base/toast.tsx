'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from 'react';
import { cn } from '@/lib/utils';

interface ToastProps extends Omit<ComponentProps<'div'>, 'children'> {
  /** Text of the warning. */
  message: string;
  icon?: React.ReactNode;
  /** Optional action label ("Desfazer"). */
  actionLabel?: string;
  onAction?: () => void;
  /** With it, the action becomes a link to the destination ("Abrir") rather than button. */
  actionHref?: string;
  /**
   * Called when time runs out. The person who uses it decides what to do (in general, take the
   * warning off the screen).
   */
  onClose?: () => void;
  /** Time on screen, in ms. `0` keeps the warning until someone closes it. Pattern: 4 seconds. */
  duration?: number;
}

/** Its button is a small pill with the colors of the page. On the phone, only text (`phone.css`). */
const ACTION =
  'bg-surface text-ink hover:bg-surface/85 focus-visible:ring-support flex h-6 shrink-0 items-center rounded-full px-2.5 text-[12px] font-medium outline-none focus-visible:ring-2';

/** What is on the screen now, the newest first. */
const standing: HTMLElement[] = [];

/** Each one stands above those that came after it: two never cover each other. */
function stack() {
  let lift = 0;
  for (const notice of standing) {
    notice.style.setProperty('--lift', `${lift}px`);
    lift += notice.offsetHeight + 8;
  }
}

/**
 * Temporary warning that disappears alone: at the bottom right of the computer and from side to side
 * on the phone (`phone.css`). Only the component; who uses saves the text and decides when to show.
 */
export function Toast({
  message,
  icon,
  actionLabel,
  onAction,
  actionHref,
  onClose,
  duration = 4000,
  className,
  ...props
}: ToastProps) {
  const notice = useRef<HTMLDivElement>(null);
  const closes = !!onClose;
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useLayoutEffect(() => {
    const element = notice.current!;
    standing.unshift(element);
    return () => {
      standing.splice(standing.indexOf(element), 1);
      stack();
    };
  }, []);
  useLayoutEffect(stack, [message]);
  /** It waits for who is reading it, or about to use its button. */
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!closes || duration <= 0 || held) return;
    let timer = 0;
    const wait = () => {
      timer = window.setTimeout(() => {
        close.current?.();
      }, duration);
    };
    wait();
    return () => clearTimeout(timer);
  }, [message, closes, duration, held]);

  return (
    <div
      ref={notice}
      data-slot="toast"
      role="status"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className={cn(
        'animate-in fade-in-0 slide-in-from-bottom-2 bg-ink text-surface text-body shadow-popover fixed right-5 bottom-5 z-60 mb-(--lift) flex min-h-[34px] w-[300px] items-center gap-2 rounded-[10px] px-4 py-2 duration-150 has-[>:is(a,button)]:pr-2',
        // Where both do not fit side by side, it stands above the bar of what is selected.
        'max-2xl:in-[body:has([data-slot=selection-bar])]:bottom-[72px]',
        className,
      )}
      {...props}
    >
      {icon}
      <span className="mr-auto">{message}</span>
      {actionLabel && actionHref ? (
        <Link href={actionHref} onClick={onAction} className={ACTION}>
          {actionLabel}
        </Link>
      ) : actionLabel ? (
        <button type="button" onClick={onAction} className={ACTION}>
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
