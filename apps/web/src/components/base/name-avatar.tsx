import { User } from 'lucide-react';
import { cn } from '@/lib/utils';

const TONES = [
  'bg-avatar-berry text-avatar-berry-ink',
  'bg-avatar-teal text-avatar-teal-ink',
  'bg-avatar-olive text-avatar-olive-ink',
  'bg-avatar-green text-avatar-green-ink',
  'bg-avatar-brown text-avatar-brown-ink',
  'bg-avatar-violet text-avatar-violet-ink',
  'bg-avatar-jade text-avatar-jade-ink',
  'bg-avatar-rust text-avatar-rust-ink',
];

/** Always the same tone for the same person, on every screen. */
function avatarTone(seed: string): string {
  let hash = 0;
  for (const letter of seed.trim().toLowerCase()) hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length]!;
}

/** Rounded square with the initial of the name, colored by person. */
export function NameAvatar({
  name,
  seed = name,
  className,
}: {
  name: string;
  /** What identifies the person. Of who uses the system, always the user id. */
  seed?: string;
  className?: string;
}) {
  const letter = /\p{L}/u.exec(name)?.[0];
  return (
    <span
      aria-hidden="true"
      data-slot="name-avatar"
      className={cn(
        'grid size-6 shrink-0 place-items-center rounded-[7px] text-[10px] font-semibold',
        avatarTone(seed),
        className,
        // Last, or a size of text given by who uses it would bring its own height of line.
        'leading-none',
      )}
    >
      {letter?.toLocaleUpperCase('pt-BR') ?? <User className="size-3.5" />}
    </span>
  );
}
