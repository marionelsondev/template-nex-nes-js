import { memory } from './memory';
import { me } from './people';

export type TaskPriority = 'none' | 'urgent' | 'high' | 'medium' | 'low';
export type TaskType = 'call' | 'mail' | 'meeting' | 'document' | 'review';

export interface MockTask {
  id: string;
  title: string;
  /** Markdown. */
  note: string;
  /** Days from today: the example never gets old. Null: no date. */
  dueIn: number | null;
  /** HH:MM. */
  time: string | null;
  done: boolean;
  priority: TaskPriority;
  type: TaskType | null;
  /** Empty: nobody. */
  ownerId: string;
  projectId: string | null;
}

type Line = [
  title: string,
  dueIn: number | null,
  ownerId: string,
  projectId: string | null,
  priority?: TaskPriority,
  type?: TaskType | null,
  time?: string | null,
  note?: string,
];

const lines: Line[] = [
  [
    'Revisar o cronograma do Projeto Aurora',
    -1,
    'u1',
    'p1',
    'urgent',
    'review',
    null,
    'Conferir as datas com o grupo antes de publicar.\n\n- [ ] Etapas\n- [ ] Responsáveis',
  ],
  ['Enviar o resumo da reunião', 0, 'u1', 'p4', 'high', 'mail', '10:30'],
  ['Conferir os cadastros novos', 0, 'u1', null, 'medium', null, '15:00'],
  ['Preparar a apresentação do Projeto Delta', 2, 'u1', 'p4', 'high', 'document'],
  ['Definir as etapas do Projeto Farol', 5, 'u1', 'p6', 'low', 'meeting', '09:00'],
  ['Organizar os documentos', null, 'u1', null, 'none', 'document'],
  ['Encerrar o Projeto Estrela', -3, 'u1', 'p5', 'medium', 'review'],
  ['Atualizar o orçamento do Projeto Colina', -9, 'u1', 'p3', 'high', 'document'],
  ['Pedir a segunda via do contrato', -18, 'u1', 'p11', 'low', 'mail'],
  ['Ligar para o Grupo Maré', 1, 'u1', 'p2', 'medium', 'call', '11:00'],
  ['Escolher as fotos do relatório', null, 'u1', 'p10'],
  ['Marcar a visita ao Grupo Serra', 12, 'u1', 'p8', 'medium', 'call'],
  ['Rever as metas do trimestre', 34, 'u1', null, 'high', 'review'],
  ['Renovar as licenças de uso', 41, 'u1', null, 'low', 'document'],
  ['Validar os textos do Projeto Itinerário', 0, 'u2', 'p9', 'high', 'review', '14:00'],
  ['Responder às dúvidas do Grupo Ipê', 1, 'u3', 'p5', 'medium', 'mail'],
  ['Planejar a próxima etapa do Projeto Orla', 3, 'u4', 'p14', 'medium', 'meeting', '16:30'],
];

export const tasks: MockTask[] = lines.map(
  (
    [title, dueIn, ownerId, projectId, priority = 'none', type = null, time = null, note = ''],
    index,
  ) => ({
    id: `t${index + 1}`,
    title,
    dueIn,
    ownerId,
    projectId,
    priority,
    type,
    time,
    note,
    done: title.startsWith('Encerrar'),
  }),
);

/** The same tasks in the home and in the page of tasks. */
export const taskMemory = memory(tasks);

/** Late or for today: the number beside "Tarefas" in the menu. */
export const pendingTasks = tasks.filter(
  ({ dueIn, done, ownerId }) => !done && ownerId === me.id && dueIn !== null && dueIn <= 0,
).length;
