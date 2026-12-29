import { brand } from '@app/shared/web';
import Image from 'next/image';
import { cn } from '@/lib/utils';

/** The mark (`public/brand/mark.svg`, black, turned white in the dark) and the name of the product. */
export function BrandLogo({
  markClassName,
  nameClassName,
  className,
}: {
  markClassName?: string;
  nameClassName?: string;
  className?: string;
}) {
  return (
    <span className={cn('flex min-w-0 items-center', className)}>
      <Image
        src="/brand/mark.svg"
        alt=""
        width={331}
        height={241}
        unoptimized
        priority
        className={cn('brand-image h-auto max-w-none shrink-0', markClassName)}
      />
      <span
        className={cn(
          'text-ink truncate font-bold tracking-tight',
          nameClassName,
          // Last, or a size of text would bring its own height of line and cut the descenders.
          'leading-[1.4]',
        )}
      >
        {brand.name}
      </span>
    </span>
  );
}
