interface MockPerson {
  id: string;
  name: string;
  email: string;
}

/** The team. The first one is who uses the demonstration. */
export const people: [MockPerson, ...MockPerson[]] = [
  { id: 'u1', name: 'Pessoa Exemplo', email: 'pessoa@example.com' },
  { id: 'u2', name: 'Marina Modelo', email: 'marina@example.com' },
  { id: 'u3', name: 'Rafael Amostra', email: 'rafael@example.com' },
  { id: 'u4', name: 'Júlia Padrão', email: 'julia@example.com' },
];

export const me = people[0];
export const personName = (id: string) => people.find((person) => person.id === id)?.name ?? '';
