'use client';

import { Building2 } from 'lucide-react';
import type { RecordField, RecordRow } from '@/components/fields';
import { groups } from '@/mock/groups';
import { memory } from '@/mock/memory';
import { ListScreen } from '../list/list-screen';
import { lookupIn, ownerRefs, refOf } from '../list/refs';

const segments = [...new Set(groups.map(({ segment }) => segment))];
const colors = ['blue', 'orange', 'green', 'purple', 'red', 'yellow'] as const;

const fields: RecordField[] = [
  { key: 'name', label: 'Nome', type: 'text', required: true },
  {
    key: 'segment',
    label: 'Segmento',
    type: 'choice',
    choices: segments.map((segment, index) => ({
      id: segment,
      label: segment,
      color: colors[index % colors.length]!,
    })),
  },
  { key: 'city', label: 'Cidade', type: 'text' },
  {
    key: 'owner',
    label: 'Responsável',
    type: 'record',
    look: 'plain',
    lookup: lookupIn(ownerRefs),
  },
  { key: 'notes', label: 'Notas', type: 'longText' },
];

const rows = memory<RecordRow[]>(
  groups.map(({ id, name, segment, city, ownerId }) => ({
    id,
    name,
    values: { segment, city, owner: refOf(ownerRefs, ownerId) },
  })),
);

export function GroupsScreen() {
  return (
    <ListScreen
      title="Grupos"
      href="/groups"
      icon={Building2}
      tone="text-list-table"
      words={{
        many: 'Grupos',
        add: 'Adicionar grupo',
        name: 'Nome do grupo',
        empty: 'Nenhum grupo com esses filtros',
      }}
      fields={fields}
      rows={rows}
      fresh={{}}
      detail={(row) => (row.values.city as string | null) ?? undefined}
      owners={ownerRefs}
      layout={{
        layout: 'grid',
        group: null,
        width: 260,
        fit: false,
        compact: false,
        total: null,
      }}
    />
  );
}
