'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment } from 'react';
import { isNavActive, navEntries } from '@/components/layout/nav-config';
import { PageActionsSlot, useCurrentTrail } from '@/components/layout/page-trail';

/** Page trail: the previous levels are links (when they have an address); the last is the page. */
function Trail() {
  const trail = useCurrentTrail();
  const pathname = usePathname();
  const Icon = navEntries.find((item) => isNavActive(pathname, item.href))?.icon;

  return (
    <nav
      aria-label="Trilha"
      className="flex min-w-0 items-center gap-2 text-base leading-[1.4] font-normal"
    >
      {Icon ? (
        <span className="bg-selection text-ink-soft grid size-6 shrink-0 place-items-center rounded-md">
          <Icon aria-hidden="true" className="size-4" />
        </span>
      ) : null}
      {trail.map((item, index) => {
        const last = index === trail.length - 1;
        return (
          <Fragment key={`${item.label}-${index}`}>
            {index > 0 ? (
              <ChevronRight aria-hidden="true" className="text-ink-tertiary size-3 shrink-0" />
            ) : null}
            {item.href && !last ? (
              <Link
                href={item.href}
                className="text-ink/72 hover:text-primary min-w-0 max-w-[28vw] truncate hover:underline"
              >
                {item.label}
              </Link>
            ) : (
              <span
                aria-current={last ? 'page' : undefined}
                className={
                  last ? 'min-w-0 truncate' : 'text-ink/72 min-w-0 truncate max-sm:max-w-[24vw]'
                }
              >
                {item.label}
              </span>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}

/** Where the person is, and the actions of the page (`PageActions`). */
export function Topbar() {
  return (
    <header
      data-slot="topbar"
      className="bg-background relative z-30 flex min-h-[59px] shrink-0 items-center gap-2 px-5 pt-[15px] pb-2.5 pointer-coarse:pt-[11px] pointer-coarse:pb-2 max-sm:px-2"
    >
      <Trail />
      <div className="ml-auto flex shrink-0 items-center gap-2 pointer-coarse:gap-0.5 max-sm:gap-0.5">
        <PageActionsSlot />
      </div>
    </header>
  );
}
