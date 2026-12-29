import { X } from 'lucide-react';
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { summariesOf, type FieldSummary, type RecordField } from '../fields';
import { dropdownItem as item, menuSurface } from '../fields/menu';
import { summaryNames } from './labels';

/** What the foot of a column calculates. The options come from the field. */
export function SummaryMenu({
  field,
  value,
  onChange,
  className = 'w-auto min-w-36 p-2',
}: {
  field: RecordField;
  value: FieldSummary | undefined;
  onChange: (summary: FieldSummary | null) => void;
  className?: string;
}) {
  return (
    <DropdownMenuContent align="center" className={cn(menuSurface, className)}>
      <DropdownMenuRadioGroup
        value={value ?? ''}
        onValueChange={(next) => onChange(next as FieldSummary)}
      >
        {summariesOf(field).map((summary) => (
          <DropdownMenuRadioItem key={summary} value={summary} className={cn(item, 'pr-8')}>
            {summaryNames[summary].name}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
      {value ? (
        <DropdownMenuItem className={item} onSelect={() => onChange(null)}>
          <X />
          Tirar o resumo
        </DropdownMenuItem>
      ) : null}
    </DropdownMenuContent>
  );
}
