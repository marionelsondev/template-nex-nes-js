'use client';

import { CircleAlert } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { BrandLogo } from '@/components/brand-logo';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Form shared by the access screens: a card on the desktop, the whole screen on the telephone. */
export function AuthFrame({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div className="auth-canvas phone:before:hidden bg-background phone:items-stretch phone:px-0 phone:py-0 relative flex min-h-dvh items-center justify-center px-4 py-8">
      <main className="bg-elevated shadow-popover phone:max-w-none phone:rounded-none phone:bg-transparent phone:px-5 phone:pt-[calc(var(--safe-top)+1rem)] phone:pb-[calc(var(--safe-bottom)+1.25rem)] phone:shadow-none phone:[&_[data-slot=required-mark]]:hidden phone:[&_input]:!scroll-mb-[calc(var(--keyboard,0px)+6rem)] relative w-full max-w-sm rounded-2xl px-6 pt-10 pb-6">
        <div className="phone:space-y-5 space-y-6">
          <header className="phone:space-y-7 phone:pb-1 phone:text-left space-y-6 pb-6 text-center">
            <BrandLogo
              className="phone:justify-start justify-center gap-1"
              markClassName="w-14"
              nameClassName="text-[28px]"
            />
            <div className="space-y-2">
              <h1 className="text-h1-compact phone:text-heading phone:font-semibold wrap-anywhere">
                {title}
              </h1>
              {subtitle ? (
                <p className="text-muted-foreground phone:text-base text-sm wrap-anywhere">
                  {subtitle}
                </p>
              ) : null}
            </div>
          </header>
          {children}
        </div>
      </main>
    </div>
  );
}

/** On the telephone, the main button of a form never goes under the keyboard nor off the screen. */
export function AuthActions({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'phone:bg-background phone:sticky phone:bottom-[var(--keyboard,0px)] phone:z-10 phone:-mx-5 phone:px-5 phone:py-2.5',
        className,
      )}
      {...props}
    />
  );
}

/** The button of an access screen: on the telephone, the whole width and the height of a finger. */
const wideAccessButton = 'phone:h-12.5 phone:rounded-2xl phone:text-base h-10 w-full text-sm';

/** The wide button of the access screens. */
export function AuthButton({ className, ...props }: ComponentProps<typeof Button>) {
  return <Button size="lg" className={cn(wideAccessButton, className)} {...props} />;
}

/** Error alert of access screens (`role="alert"`). */
export function AuthAlert({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="bg-state-error-bg text-destructive phone:rounded-xl phone:py-3 phone:text-base flex gap-2 rounded-md px-4 py-2 text-sm leading-tight"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}
