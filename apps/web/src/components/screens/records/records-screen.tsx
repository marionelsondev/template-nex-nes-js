'use client';

import { Users } from 'lucide-react';
import type { RecordField, RecordRow } from '@/components/fields';
import { memory } from '@/mock/memory';
import { records } from '@/mock/records';
import { ListScreen } from '../list/list-screen';
import { groupRefs, lookupIn, ownerRefs, refOf } from '../list/refs';

const fields: RecordField[] = [
  { key: 'name', label: 'Nome', type: 'text', required: true },
  { key: 'email', label: 'E-mail', type: 'email' },
  { key: 'phone', label: 'Telefone', type: 'phone' },
  { key: 'group', label: 'Grupo', type: 'record', lookup: lookupIn(groupRefs) },
  {
    key: 'status',
    label: 'Situação',
    type: 'choice',
    required: true,
    choices: [
      { id: 'active', label: 'Ativo', color: 'green' },
      { id: 'waiting', label: 'Aguardando', color: 'orange' },
      { id: 'inactive', label: 'Inativo', color: 'slate' },
    ],
  },
  {
    key: 'owner',
    label: 'Responsável',
    type: 'record',
    look: 'plain',
    lookup: lookupIn(ownerRefs),
  },
  { key: 'role', label: 'Função', type: 'text' },
  {
    key: 'tags',
    label: 'Etiquetas',
    type: 'choices',
    choices: [
      { id: 'novo', label: 'Novo', color: 'blue' },
      { id: 'parceiro', label: 'Parceiro', color: 'purple' },
      { id: 'prioridade', label: 'Prioridade', color: 'red' },
    ],
  },
  { key: 'createdOn', label: 'Criado em', type: 'date' },
  { key: 'notes', label: 'Notas', type: 'longText' },
];

const rows = memory<RecordRow[]>(
  records.map((record) => ({
    id: record.id,
    name: record.name,
    values: {
      email: record.email,
      phone: record.phone,
      group: refOf(groupRefs, record.groupId),
      status: record.status,
      owner: refOf(ownerRefs, record.ownerId),
      role: record.role || null,
      tags: record.tags.length ? record.tags : null,
      createdOn: record.createdOn,
    },
  })),
);

export function RecordsScreen() {
  return (
    <ListScreen
      title="Registros"
      href="/records"
      icon={Users}
      tone="text-list-people"
      words={{
        many: 'Registros',
        add: 'Adicionar registro',
        name: 'Nome do registro',
        empty: 'Nenhum registro com esses filtros',
      }}
      fields={fields}
      rows={rows}
      fresh={{ status: 'active' }}
      detail={(row) => (row.values.group as { name: string } | null)?.name}
      owners={ownerRefs}
      layout={{
        layout: 'grid',
        group: null,
        width: 260,
        fit: false,
        compact: false,
        total: null,
      }}
      view={{
        visible: ['name', 'email', 'phone', 'group', 'status', 'owner', 'tags', 'createdOn'],
      }}
    />
  );
}
