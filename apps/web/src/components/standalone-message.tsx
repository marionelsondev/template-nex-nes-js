import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/brand-logo';
import { cn } from '@/lib/utils';

/**
 * A message in place of the app: page not found, unexpected error, waiting for approval, refused.
 * In the middle of the page on the desktop; on the telephone, the whole screen, with the brand on top and the buttons
 * at the bottom. It does not depend on session or data.
 */
export function StandaloneMessage({
  icon,
  title,
  titleClassName,
  children,
  actions,
}: {
  icon: ReactNode;
  title: string;
  titleClassName?: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <main className="bg-background phone:min-h-dvh phone:items-stretch phone:p-0 flex min-h-screen items-center justify-center p-6">
      <section className="phone:flex phone:max-w-none phone:flex-col phone:px-5 phone:pt-[calc(var(--safe-top)+1rem)] phone:pb-[calc(var(--safe-bottom)+1.25rem)] w-full max-w-md space-y-5 text-center">
        <BrandLogo
          className="phone:flex hidden gap-1"
          markClassName="w-10"
          nameClassName="text-xl"
        />
        <div className="phone:my-auto space-y-5">
          <div className="bg-surface-subtle text-ink-tertiary mx-auto phone:size-14 phone:[&_svg]:size-7 flex size-10 items-center justify-center rounded-full">
            {icon}
          </div>
          <div className="space-y-2">
            <h1
              className={cn(
                'text-h2 phone:text-heading phone:font-semibold wrap-anywhere',
                titleClassName,
              )}
            >
              {title}
            </h1>
            <div className="text-muted-foreground phone:text-base space-y-2 text-sm leading-relaxed wrap-anywhere">
              {children}
            </div>
          </div>
        </div>
        <div className="phone:flex-col phone:[&>[data-slot=button]]:h-12.5 phone:[&>[data-slot=button]]:rounded-2xl phone:[&>[data-slot=button]]:text-base flex flex-wrap justify-center gap-2">
          {actions}
        </div>
      </section>
    </main>
  );
}
