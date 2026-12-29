import { Ellipsis, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

/** The menu at the end of a line, with what takes something out. */
export function RowMenu({
  name,
  busy,
  label,
  icon: Icon,
  onSelect,
}: {
  name: string;
  busy: boolean;
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" disabled={busy} aria-label={`Opções de ${name}`}>
          <Ellipsis aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-48">
        <DropdownMenuItem variant="destructive" onSelect={onSelect}>
          <Icon aria-hidden="true" />
          {label}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
