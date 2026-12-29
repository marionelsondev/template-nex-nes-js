import {
  Calendar,
  CaseSensitive,
  Clock,
  DollarSign,
  Hash,
  Link2,
  Mail,
  MapPin,
  Percent,
  Phone,
  Star,
  Tag,
  Tags,
  ToggleLeft,
  UserRound,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { FieldType } from './types';

const icons: Record<FieldType, LucideIcon> = {
  text: CaseSensitive,
  longText: CaseSensitive,
  number: Hash,
  percent: Percent,
  money: DollarSign,
  rating: Star,
  boolean: ToggleLeft,
  date: Calendar,
  datetime: Clock,
  time: Clock,
  link: Link2,
  email: Mail,
  emails: Mail,
  phone: Phone,
  phones: Phone,
  location: MapPin,
  choice: Tag,
  choices: Tags,
  record: UserRound,
  records: UsersRound,
};

/** The mark of a type of field, beside its name. */
export function FieldIcon({ type, className }: { type: FieldType; className?: string }) {
  const Icon = icons[type];
  return <Icon aria-hidden className={cn('text-ink-tertiary size-3.5 shrink-0', className)} />;
}
