import { fold } from '@/lib/matches';

interface MockRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  groupId: string;
  status: 'active' | 'waiting' | 'inactive';
  /** Empty: nobody. */
  ownerId: string;
  role: string;
  tags: string[];
  createdOn: string;
}

type Line = [
  name: string,
  groupId: string,
  status: MockRecord['status'],
  ownerId: string,
  role: string,
  tags: string[],
  createdOn: string,
];

const lines: Line[] = [
  ['Ana Exemplo', 'g1', 'active', 'u1', 'Coordenação', ['novo'], '2026-01-01'],
  ['Bruno Modelo', 'g2', 'active', 'u4', 'Operação', ['parceiro'], '2026-08-12'],
  ['Carla Amostra', 'g3', 'waiting', 'u3', 'Finanças', [], '2026-03-23'],
  ['Diego Protótipo', 'g4', 'active', 'u2', 'Atendimento', ['novo', 'prioridade'], '2026-10-06'],
  ['Elisa Padrão', 'g5', 'inactive', 'u2', 'Direção', ['prioridade'], '2026-05-17'],
  ['Fábio Exemplo', 'g6', 'active', 'u1', 'Coordenação', [], '2026-12-28'],
  ['Gabriela Modelo', 'g1', 'waiting', 'u4', 'Operação', ['parceiro', 'prioridade'], '2026-07-11'],
  ['Heitor Amostra', 'g4', 'active', 'u3', 'Finanças', ['novo'], '2026-02-22'],
  ['Isabela Exemplo', 'g5', 'waiting', '', 'Atendimento', ['parceiro'], '2026-09-05'],
  ['João Protótipo', 'g10', 'active', 'u2', 'Direção', [], '2026-04-16'],
  ['Karina Modelo', 'g3', 'active', 'u1', '', ['novo', 'prioridade'], '2026-11-27'],
  ['Lucas Padrão', 'g8', 'inactive', 'u4', 'Operação', ['prioridade'], '2026-06-10'],
  ['Manuela Amostra', 'g1', 'active', 'u4', 'Finanças', [], '2026-01-21'],
  [
    'Nicolas Exemplo',
    'g6',
    'waiting',
    'u3',
    'Atendimento',
    ['parceiro', 'prioridade'],
    '2026-08-04',
  ],
  ['Olívia Modelo', 'g11', 'active', 'u2', 'Direção', ['novo'], '2026-03-15'],
  ['Paulo Protótipo', 'g4', 'waiting', 'u1', 'Coordenação', ['parceiro'], '2026-10-26'],
  ['Quitéria Padrão', 'g9', 'active', 'u1', 'Operação', [], '2026-05-09'],
  ['Renato Amostra', 'g2', 'active', '', 'Finanças', ['novo', 'prioridade'], '2026-12-20'],
  ['Sofia Exemplo', 'g7', 'inactive', 'u3', 'Atendimento', ['prioridade'], '2026-07-03'],
  ['Tiago Modelo', 'g12', 'active', 'u2', 'Direção', [], '2026-02-14'],
  ['Úrsula Padrão', 'g5', 'waiting', 'u2', 'Coordenação', ['parceiro', 'prioridade'], '2026-09-25'],
  ['Vicente Amostra', 'g10', 'active', 'u1', '', ['novo'], '2026-04-08'],
  ['Wagner Exemplo', 'g3', 'waiting', 'u4', 'Finanças', ['parceiro'], '2026-11-19'],
  ['Yasmin Protótipo', 'g8', 'active', 'u3', 'Atendimento', [], '2026-06-02'],
  ['Zélia Modelo', 'g1', 'active', 'u3', 'Direção', ['novo', 'prioridade'], '2026-01-13'],
  ['Alice Padrão', 'g6', 'inactive', 'u2', 'Coordenação', ['prioridade'], '2026-08-24'],
  ['Bento Amostra', 'g11', 'active', '', 'Operação', [], '2026-03-07'],
  ['Cecília Exemplo', 'g4', 'waiting', 'u4', 'Finanças', ['parceiro', 'prioridade'], '2026-10-18'],
  ['Daniel Modelo', 'g9', 'active', 'u4', 'Atendimento', ['novo'], '2026-05-01'],
  ['Ester Protótipo', 'g2', 'waiting', 'u3', 'Direção', ['parceiro'], '2026-12-12'],
  ['Felipe Padrão', 'g7', 'active', 'u2', 'Coordenação', [], '2026-07-23'],
  ['Giovana Amostra', 'g12', 'active', 'u1', 'Operação', ['novo', 'prioridade'], '2026-02-06'],
  ['Hugo Exemplo', 'g5', 'inactive', 'u1', '', ['prioridade'], '2026-09-17'],
  ['Iara Modelo', 'g10', 'active', 'u4', 'Atendimento', [], '2026-04-28'],
  ['Jonas Protótipo', 'g3', 'waiting', 'u3', 'Direção', ['parceiro', 'prioridade'], '2026-11-11'],
  ['Lívia Padrão', 'g8', 'active', '', 'Coordenação', ['novo'], '2026-06-22'],
  ['Marcos Amostra', 'g1', 'waiting', 'u2', 'Operação', ['parceiro'], '2026-01-05'],
  ['Nina Exemplo', 'g6', 'active', 'u1', 'Finanças', [], '2026-08-16'],
  ['Otávio Modelo', 'g11', 'active', 'u4', 'Atendimento', ['novo', 'prioridade'], '2026-03-27'],
  ['Priscila Padrão', 'g4', 'inactive', 'u3', 'Direção', ['prioridade'], '2026-10-10'],
];

/** The people of the example. In a real product: whatever the business keeps. */
export const records: MockRecord[] = lines.map(
  ([name, groupId, status, ownerId, role, tags, createdOn], index) => {
    const number = String(index + 1);
    return {
      id: `r${number}`,
      name,
      email: `${fold(name.split(' ')[0]!)}@example.com`,
      phone: `(11) 90000-${number.padStart(4, '0')}`,
      groupId,
      status,
      ownerId,
      role,
      tags,
      createdOn,
    };
  },
);
