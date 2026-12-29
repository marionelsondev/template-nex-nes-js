export interface MockEvent {
  id: string;
  title: string;
  /** Days from today: the example never gets old. */
  dayIn: number;
  /** HH:MM. Null: the whole day. */
  start: string | null;
  end: string | null;
  place: string;
  notes: string;
  people: string[];
  projectId: string | null;
}

export const events: MockEvent[] = [
  {
    id: 'e1',
    title: 'Conversa rápida da equipe',
    dayIn: 0,
    start: '09:00',
    end: '09:30',
    place: 'Sala 1',
    notes: 'Cada pessoa conta o que fez ontem e o que faz hoje.',
    people: ['u1', 'u2', 'u3', 'u4'],
    projectId: null,
  },
  {
    id: 'e2',
    title: 'Revisão do Projeto Aurora',
    dayIn: 0,
    start: '11:00',
    end: '12:00',
    place: 'Chamada de vídeo',
    notes: 'Validar a primeira entrega e combinar as datas de janeiro.',
    people: ['u1', 'u2'],
    projectId: 'p1',
  },
  {
    id: 'e3',
    title: 'Planejamento da semana',
    dayIn: 0,
    start: '15:30',
    end: '16:30',
    place: 'Sala 2',
    notes: '',
    people: ['u1', 'u3'],
    projectId: null,
  },
  {
    id: 'e4',
    title: 'Dia de organização',
    dayIn: 1,
    start: null,
    end: null,
    place: '',
    notes: 'Sem reuniões: um dia para colocar os documentos em ordem.',
    people: ['u1'],
    projectId: null,
  },
  {
    id: 'e5',
    title: 'Visita ao Grupo Maré',
    dayIn: 2,
    start: '10:00',
    end: '12:00',
    place: 'Santos',
    notes: 'Levar a proposta de etapas do Projeto Bússola.',
    people: ['u1', 'u2'],
    projectId: 'p2',
  },
  {
    id: 'e6',
    title: 'Apresentação do Projeto Delta',
    dayIn: 3,
    start: '14:00',
    end: '15:00',
    place: 'Chamada de vídeo',
    notes: '',
    people: ['u1', 'u4'],
    projectId: 'p4',
  },
  {
    id: 'e7',
    title: 'Encerramento do Projeto Estrela',
    dayIn: -1,
    start: '16:00',
    end: '17:00',
    place: 'Sala 1',
    notes: 'Tudo entregue. Falta arquivar os documentos.',
    people: ['u1', 'u2', 'u3'],
    projectId: 'p5',
  },
  {
    id: 'e8',
    title: 'Conversa com o Grupo Serra',
    dayIn: 7,
    start: '10:30',
    end: '11:15',
    place: 'Chamada de vídeo',
    notes: '',
    people: ['u1', 'u4'],
    projectId: 'p8',
  },
];
