interface MockProject {
  id: string;
  name: string;
  groupId: string;
  stage: 'planned' | 'doing' | 'review' | 'done';
  /** Empty: nobody. */
  ownerId: string;
  budgetCents: number;
  priority: 'high' | 'medium' | 'low';
  progress: number;
  /** Empty: no date. */
  dueOn: string;
  /** Markdown. */
  notes: string;
}

export const stageLabels: Record<MockProject['stage'], string> = {
  planned: 'Planejado',
  doing: 'Em andamento',
  review: 'Em revisão',
  done: 'Concluído',
};

type Line = [
  name: string,
  groupId: string,
  stage: MockProject['stage'],
  ownerId: string,
  budget: number,
  priority: MockProject['priority'],
  progress: number,
  dueOn: string,
  notes?: string,
];

const lines: Line[] = [
  [
    'Projeto Aurora',
    'g1',
    'doing',
    'u1',
    48000,
    'high',
    60,
    '2027-01-15',
    'O cronograma foi revisto com o grupo.\n\n## Próximos passos\n\n- Validar a primeira entrega\n- Marcar a revisão de janeiro',
  ],
  ['Projeto Bússola', 'g2', 'planned', 'u2', 21500, 'medium', 0, '2027-02-10'],
  ['Projeto Colina', 'g3', 'review', 'u3', 35200, 'high', 90, '2027-01-08'],
  ['Projeto Delta', 'g4', 'doing', 'u4', 64000, 'medium', 45, '2027-01-29'],
  ['Projeto Estrela', 'g5', 'done', 'u1', 18900, 'low', 100, '2026-12-11'],
  ['Projeto Farol', 'g4', 'planned', 'u4', 52000, 'high', 10, '2027-02-22'],
  ['Projeto Girassol', 'g6', 'planned', 'u1', 12750, 'low', 0, ''],
  ['Projeto Harmonia', 'g7', 'doing', 'u2', 27300, 'low', 30, '2027-02-05'],
  ['Projeto Itinerário', 'g8', 'review', 'u4', 41800, 'medium', 85, '2027-01-12'],
  ['Projeto Jangada', 'g9', 'done', 'u3', 15600, 'medium', 100, '2026-12-18'],
  ['Projeto Lavoura', 'g10', 'doing', '', 33450, 'medium', 55, '2027-01-20'],
  ['Projeto Mosaico', 'g12', 'planned', 'u2', 29900, 'medium', 5, '2027-03-03'],
  ['Projeto Nascente', 'g3', 'done', 'u1', 24000, 'high', 100, '2026-12-04'],
  ['Projeto Orla', 'g6', 'review', 'u3', 19700, 'low', 80, '2027-01-19'],
];

/** The cards of the board. */
export const projects: MockProject[] = lines.map(
  ([name, groupId, stage, ownerId, budget, priority, progress, dueOn, notes = ''], index) => ({
    id: `p${index + 1}`,
    name,
    groupId,
    stage,
    ownerId,
    budgetCents: budget * 100,
    priority,
    progress,
    dueOn,
    notes,
  }),
);

export const projectName = (id: string) =>
  projects.find((project) => project.id === id)?.name ?? '';
