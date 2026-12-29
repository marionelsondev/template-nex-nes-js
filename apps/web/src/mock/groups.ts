interface MockGroup {
  id: string;
  name: string;
  segment: string;
  city: string;
  ownerId: string;
}

/** What gathers records. In a real product: companies, teams, projects. */
export const groups: MockGroup[] = [
  { id: 'g1', name: 'Grupo Horizonte', segment: 'Educação', city: 'São Paulo', ownerId: 'u2' },
  { id: 'g2', name: 'Grupo Maré', segment: 'Logística', city: 'Santos', ownerId: 'u3' },
  { id: 'g3', name: 'Grupo Cerrado', segment: 'Agricultura', city: 'Goiânia', ownerId: 'u1' },
  { id: 'g4', name: 'Grupo Farol', segment: 'Tecnologia', city: 'Florianópolis', ownerId: 'u4' },
  { id: 'g5', name: 'Grupo Ipê', segment: 'Saúde', city: 'Belo Horizonte', ownerId: 'u2' },
  { id: 'g6', name: 'Grupo Litoral', segment: 'Turismo', city: 'Recife', ownerId: 'u1' },
  { id: 'g7', name: 'Grupo Serra', segment: 'Educação', city: 'Curitiba', ownerId: 'u4' },
  { id: 'g8', name: 'Grupo Planalto', segment: 'Tecnologia', city: 'Brasília', ownerId: 'u3' },
  { id: 'g9', name: 'Grupo Manguezal', segment: 'Turismo', city: 'São Luís', ownerId: 'u2' },
  { id: 'g10', name: 'Grupo Araucária', segment: 'Agricultura', city: 'Londrina', ownerId: 'u1' },
  { id: 'g11', name: 'Grupo Pampa', segment: 'Logística', city: 'Porto Alegre', ownerId: 'u3' },
  { id: 'g12', name: 'Grupo Mirante', segment: 'Saúde', city: 'Salvador', ownerId: 'u4' },
];

export const groupName = (id: string) => groups.find((group) => group.id === id)?.name ?? '';
