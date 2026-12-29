'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { ptBR } from 'react-day-picker/locale/pt-BR';

import { cn } from '@/lib/utils';

/** The days of the week in the header, from Sunday to Saturday, as in the reference calendar. */
const WEEKDAYS = ['do', '2ª', '3ª', '4ª', '5ª', '6ª', 'sá'] as const;

const navButton =
  'bg-card hover:bg-muted focus-visible:ring-ring/50 focus-visible:border-ring inline-flex size-9 items-center justify-center rounded-md border shadow-xs outline-none focus-visible:ring-3 disabled:pointer-events-none disabled:opacity-50';

/**
 * Calendar (the shadcn/ui Calendar, on react-day-picker), in pt-BR and with the design of
 * the application: the month in blue in the center, between the two navigation buttons; the days of
 * the week abbreviated in a proper line; the day chosen in a blue square; the days of another gray
 * month.
 */
function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  formatters,
  components,
  ...props
}: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      locale={ptBR}
      showOutsideDays={showOutsideDays}
      data-slot="calendar"
      className={cn('bg-popover text-popover-foreground w-fit', className)}
      classNames={{
        months: 'relative',
        month: 'flex flex-col',
        nav: 'absolute inset-x-2 top-2 z-10 flex items-center justify-between',
        button_previous: navButton,
        button_next: navButton,
        month_caption: 'flex h-13 items-center justify-center border-b px-12',
        caption_label: 'text-primary text-base font-bold',
        month_grid: 'mx-2 mb-2 border-collapse',
        weekdays: 'border-b',
        weekday: 'text-muted-foreground text-small size-10 text-center font-normal',
        week: '',
        day: cn(
          'size-10 p-0 text-center',
          'data-[selected=true]:[&>button]:bg-primary data-[selected=true]:[&>button]:text-primary-foreground data-[selected=true]:[&>button]:font-bold',
          '[&[data-today=true]:not([data-selected=true])>button]:text-primary [&[data-today=true]:not([data-selected=true])>button]:font-semibold',
          '[&[data-outside=true]:not([data-selected=true])>button]:text-muted-foreground',
          'data-[disabled=true]:[&>button]:pointer-events-none data-[disabled=true]:[&>button]:opacity-40',
        ),
        day_button:
          'text-body hover:bg-muted focus-visible:ring-ring/50 inline-flex size-9 items-center justify-center rounded-md outline-none focus-visible:ring-3',
        hidden: 'invisible',
        ...classNames,
      }}
      formatters={{
        formatWeekdayName: (date) => WEEKDAYS[date.getDay()] ?? '',
        ...formatters,
      }}
      components={{
        Chevron: ({ orientation, className: chevronClass }) =>
          orientation === 'left' ? (
            <ChevronLeft className={cn('size-4', chevronClass)} aria-hidden="true" />
          ) : (
            <ChevronRight className={cn('size-4', chevronClass)} aria-hidden="true" />
          ),
        ...components,
      }}
      {...props}
    />
  );
}

export { Calendar };
