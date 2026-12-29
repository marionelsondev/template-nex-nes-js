'use client';

import { Columns3 } from 'lucide-react';
import type { RecordField, RecordRow } from '@/components/fields';
import { MANUAL } from '@/components/table';
import { memory } from '@/mock/memory';
import { projects, stageLabels } from '@/mock/projects';
import { ListScreen } from '../list/list-screen';
import { groupRefs, lookupIn, ownerRefs, refOf } from '../list/refs';

const fields: RecordField[] = [
  { key: 'name', label: 'Nome', type: 'text', required: true },
  {
    key: 'stage',
    label: 'Etapa',
    type: 'choice',
    required: true,
    choices: [
      { id: 'planned', label: stageLabels.planned, color: 'blue' },
      { id: 'doing', label: stageLabels.doing, color: 'orange' },
      { id: 'review', label: stageLabels.review, color: 'purple' },
      { id: 'done', label: stageLabels.done, color: 'green' },
    ],
  },
  { key: 'budget', label: 'Orçamento', type: 'money' },
  { key: 'group', label: 'Grupo', type: 'record', lookup: lookupIn(groupRefs) },
  {
    key: 'owner',
    label: 'Responsável',
    type: 'record',
    look: 'plain',
    lookup: lookupIn(ownerRefs),
  },
  { key: 'dueOn', label: 'Prazo', type: 'date', layout: 'short' },
  {
    key: 'priority',
    label: 'Prioridade',
    type: 'choice',
    choices: [
      { id: 'high', label: 'Alta', color: 'red' },
      { id: 'medium', label: 'Média', color: 'yellow' },
      { id: 'low', label: 'Baixa', color: 'slate' },
    ],
  },
  { key: 'progress', label: 'Progresso', type: 'percent' },
  { key: 'notes', label: 'Notas', type: 'longText' },
];

const rows = memory<RecordRow[]>(
  projects.map((project) => ({
    id: project.id,
    name: project.name,
    values: {
      stage: project.stage,
      budget: { cents: project.budgetCents, currency: 'BRL' },
      group: refOf(groupRefs, project.groupId),
      owner: refOf(ownerRefs, project.ownerId),
      dueOn: project.dueOn || null,
      priority: project.priority,
      progress: project.progress,
      notes: project.notes || null,
    },
  })),
);

export function BoardScreen() {
  return (
    <ListScreen
      title="Quadro"
      href="/board"
      icon={Columns3}
      tone="text-list-stages"
      words={{
        many: 'Projetos',
        add: 'Adicionar projeto',
        name: 'Nome do projeto',
        empty: 'Nenhum projeto com esses filtros',
      }}
      fields={fields}
      rows={rows}
      fresh={{ stage: 'planned', progress: 0 }}
      detail={(row) => (row.values.group as { name: string } | null)?.name}
      owners={ownerRefs}
      layout={{
        layout: 'board',
        group: 'stage',
        width: 260,
        fit: true,
        compact: false,
        total: { field: 'budget', summary: 'sum' },
      }}
      view={{
        visible: ['name', 'stage', 'budget', 'group', 'owner', 'dueOn'],
        sort: { field: MANUAL, desc: false },
      }}
    />
  );
}
