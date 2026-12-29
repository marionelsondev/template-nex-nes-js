'use client';

import { SquareCheck, Trash2, UserRound, UserRoundX, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import type { RecordField, RecordRef, RecordRow } from '@/components/fields';
import { MenuSearch, menuSurface, type MenuOption } from '@/components/fields/menu';
import { NameAvatar } from '@/components/base/name-avatar';
import { SelectionAction, SelectionBar } from '@/components/table';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { ListWords } from './list-screen';

const NOBODY = 'nobody';

function ActionMenu({
  label,
  icon,
  options,
  onChoose,
}: {
  label: string;
  icon: LucideIcon;
  options: readonly MenuOption[];
  onChoose: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <SelectionAction label={label} icon={icon} />
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="center"
        sideOffset={10}
        collisionPadding={8}
        aria-label={label}
        className={`${menuSurface} w-[300px] overflow-hidden p-0`}
      >
        <MenuSearch
          label={label}
          options={options}
          onChoose={(key) => {
            setOpen(false);
            onChoose(key);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

/** What can be done with several records of a list at once. */
export function ListSelection({
  rows,
  words,
  choice,
  owner,
  owners,
  onChange,
  onDelete,
  onClear,
}: {
  rows: readonly RecordRow[];
  words: ListWords;
  /** The field of one option that is changed for all of them. */
  choice: RecordField | undefined;
  owner: RecordField | undefined;
  owners: readonly RecordRef[];
  onChange: (field: RecordField, value: string | RecordRef | null) => void;
  onDelete: () => void;
  onClear: () => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const what =
    rows.length === 1 && rows[0] ? rows[0].name : `${rows.length} ${words.many.toLowerCase()}`;
  return (
    <>
      <SelectionBar count={rows.length} onClear={onClear}>
        {choice && (
          <ActionMenu
            label={choice.label}
            icon={SquareCheck}
            options={(choice.choices ?? []).map(({ id, label }) => ({ key: id, label }))}
            onChoose={(id) => onChange(choice, id)}
          />
        )}
        {owner && (
          <ActionMenu
            label={owner.label}
            icon={UserRound}
            options={[
              { key: NOBODY, label: 'Ninguém', icon: <UserRoundX aria-hidden /> },
              ...owners.map(({ id, name }) => ({
                key: id,
                label: name,
                icon: (
                  <NameAvatar name={name} seed={id} className="size-4 rounded-[40%] text-[8px]" />
                ),
              })),
            ]}
            onChoose={(id) => onChange(owner, owners.find((one) => one.id === id) ?? null)}
          />
        )}
        <SelectionAction label="Excluir" icon={Trash2} onClick={() => setDeleting(true)} />
      </SelectionBar>
      <ConfirmDialog
        open={deleting}
        title={`Excluir ${what}?`}
        description="Dá para desfazer logo depois de excluir."
        confirmLabel="Excluir"
        destructive
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          setDeleting(false);
          onDelete();
        }}
      />
    </>
  );
}
