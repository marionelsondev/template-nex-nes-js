import { memory } from './memory';
import { me, people } from './people';
import { records } from './records';

export interface MockAttachment {
  name: string;
  bytes: number;
}
export interface MockMessage {
  id: string;
  /** An e-mail address, as in the others. `contactName` says whose. */
  from: string;
  to: string[];
  cc: string[];
  /** Days from today, zero or less: the example never gets old. */
  dayIn: number;
  /** HH:MM. */
  time: string;
  text: string;
  attachments: MockAttachment[];
}
/** What is being written and was not sent. */
export interface MockDraft {
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  text: string;
  dayIn: number;
  time: string;
}
export interface MockThread {
  id: string;
  channel: 'email' | 'team';
  subject: string;
  unread: boolean;
  archived: boolean;
  projectId: string | null;
  /** The oldest first. Empty: a new message that is still a draft. */
  messages: MockMessage[];
  draft: MockDraft | null;
}

/** Who can be found by name when writing. */
export const contacts = [...people, ...records].map(({ id, name, email }) => ({ id, name, email }));
const byEmail = new Map(contacts.map((contact) => [contact.email, contact]));
const byId = new Map(contacts.map((contact) => [contact.id, contact]));

export const contactName = (email: string) => byEmail.get(email)?.name ?? email;
/** What gives the avatar its color: the same as on the other screens. */
export const contactSeed = (email: string) => byEmail.get(email)?.id ?? email;

type Said = [from: string, dayIn: number, time: string, text: string, files?: MockAttachment[]];
interface Talk extends Partial<Pick<MockThread, 'channel' | 'unread' | 'archived' | 'projectId'>> {
  subject: string;
  /** Everyone in it, by the id of the person. */
  people: string[];
  said: Said[];
  draft?: string;
}

const talks: Talk[] = [
  {
    subject: 'Datas da próxima etapa do Projeto Aurora',
    people: ['r1', 'u1', 'u2'],
    unread: true,
    projectId: 'p1',
    said: [
      [
        'u1',
        -1,
        '16:40',
        'Oi, Ana.\n\nSegue a proposta de datas para a próxima etapa. Se estiver tudo certo, publicamos o cronograma ainda nesta semana.',
        [{ name: 'cronograma.pdf', bytes: 248_320 }],
      ],
      ['u2', -1, '17:05', 'Conferi com a equipe e conseguimos cumprir todas as datas.'],
      [
        'r1',
        0,
        '08:42',
        'Bom dia!\n\nAs datas funcionam para nós. Só pedimos que a revisão final fique para depois do dia 15.\n\nObrigada,\nAna',
      ],
    ],
  },
  {
    subject: 'Documentos do cadastro',
    people: ['r2', 'u1'],
    unread: true,
    said: [
      [
        'r2',
        0,
        '08:10',
        'Olá,\n\nEnvio os dois documentos que faltavam. Precisa de mais alguma coisa?',
        [
          { name: 'cadastro.pdf', bytes: 91_140 },
          { name: 'comprovante.png', bytes: 412_700 },
        ],
      ],
    ],
  },
  {
    subject: 'Visita na próxima semana',
    people: ['r3', 'u1'],
    projectId: 'p2',
    said: [
      ['r3', -1, '14:22', 'Podemos marcar a visita para terça ou quarta?'],
      ['u1', -1, '15:01', 'Terça às 10h funciona bem. Levo a proposta de etapas.'],
      ['r3', -1, '15:30', 'Combinado. O endereço está em https://example.com/como-chegar.'],
    ],
  },
  {
    subject: 'Dúvida sobre o acesso',
    people: ['r4', 'u1'],
    unread: true,
    said: [
      [
        'r4',
        -1,
        '09:18',
        'Recebi o convite, mas não sei qual e-mail usar para entrar. Pode me ajudar?',
      ],
    ],
    draft: 'Oi, Diego.\n\nUse o mesmo e-mail em que você recebeu o convite.',
  },
  {
    subject: 'Material da apresentação',
    people: ['u4', 'u1', 'r8'],
    projectId: 'p4',
    said: [
      [
        'u4',
        -3,
        '11:47',
        'Deixei a apresentação pronta para revisão. Os números da página 4 ainda podem mudar.',
        [{ name: 'apresentacao.pptx', bytes: 1_843_200 }],
      ],
    ],
  },
  {
    subject: 'Resumo da reunião',
    people: ['u1', 'r5', 'r9'],
    said: [
      [
        'u1',
        -4,
        '17:55',
        'Pessoal, este é o resumo da reunião:\n\n1. O escopo foi aprovado.\n2. As etapas começam na segunda-feira.\n3. A próxima conversa fica para daqui a duas semanas.',
      ],
    ],
  },
  {
    subject: 'Atualização de endereço',
    people: ['r6', 'u1'],
    said: [
      ['r6', -6, '10:05', 'Mudamos de endereço neste mês. Pode atualizar o cadastro, por favor?'],
      ['u1', -6, '10:31', 'Atualizado. Obrigado por avisar!'],
    ],
  },
  {
    subject: 'Pesquisa de satisfação',
    people: ['r7', 'u1'],
    said: [
      ['r7', -12, '13:15', 'Respondemos a pesquisa. No geral, a equipe gostou muito do resultado.'],
    ],
  },
  {
    subject: 'Revisão do texto da página inicial',
    people: ['r10', 'u1', 'u3'],
    projectId: 'p3',
    said: [
      ['u1', -20, '09:30', 'Segue o texto novo da página inicial para revisão.'],
      ['r10', -19, '16:12', 'Aprovado, com duas mudanças pequenas no segundo parágrafo.'],
    ],
  },
  {
    subject: 'Boas-vindas ao projeto',
    people: ['u1', 'r11'],
    said: [['u1', -45, '08:50', 'Seja bem-vinda! Neste e-mail estão os próximos passos.']],
  },
  {
    subject: 'Encerramento do Projeto Estrela',
    people: ['r12', 'u1'],
    archived: true,
    projectId: 'p5',
    said: [['r12', -9, '18:02', 'Tudo recebido. Obrigado pelo trabalho de vocês!']],
  },
  {
    subject: 'Convite para o encontro anual',
    people: ['r13', 'u1'],
    archived: true,
    said: [['r13', -38, '12:20', 'O encontro deste ano será em Florianópolis. Reserve a data!']],
  },
  {
    channel: 'team',
    subject: 'Prioridades da semana',
    people: ['u2', 'u1', 'u3', 'u4'],
    unread: true,
    said: [
      ['u2', 0, '08:30', 'Bom dia! O que cada pessoa pretende terminar nesta semana?'],
      ['u3', 0, '08:44', 'Eu termino a revisão do Projeto Bússola.'],
    ],
  },
  {
    channel: 'team',
    subject: 'Sala de reunião',
    people: ['u3', 'u1'],
    said: [
      ['u3', -1, '11:10', 'A sala 2 está reservada para nós amanhã às 15h30.'],
      ['u1', -1, '11:12', 'Perfeito, obrigado.'],
    ],
  },
  {
    channel: 'team',
    subject: 'Modelo de documento',
    people: ['u4', 'u1', 'u2'],
    said: [
      [
        'u4',
        -5,
        '14:00',
        'Subi a versão nova do modelo. Usem esta daqui para a frente.',
        [{ name: 'modelo.docx', bytes: 65_536 }],
      ],
    ],
  },
];

const emailOf = (id: string) => byId.get(id)!.email;

const start: MockThread[] = talks.map((talk, index) => {
  const id = `m${index + 1}`;
  return {
    id,
    channel: talk.channel ?? 'email',
    subject: talk.subject,
    unread: talk.unread ?? false,
    archived: talk.archived ?? false,
    projectId: talk.projectId ?? null,
    messages: talk.said.map(([from, dayIn, time, text, attachments = []], at) => ({
      id: `${id}-${at + 1}`,
      from: emailOf(from),
      to: talk.people.filter((person) => person !== from).map(emailOf),
      cc: [],
      dayIn,
      time,
      text,
      attachments,
    })),
    draft: talk.draft
      ? {
          to: talk.people.map(emailOf).filter((email) => email !== me.email),
          cc: [],
          bcc: [],
          subject: `Re: ${talk.subject}`,
          text: talk.draft,
          dayIn: 0,
          time: '08:55',
        }
      : null,
  };
});

export const threadMemory = memory(start);
