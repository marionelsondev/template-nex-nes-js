import type { DetailName, PaletteGroup, PaletteName, StateName } from '@app/ui-tokens';

type Label = readonly [label: string, use: string];

export const groupLabels: Record<PaletteGroup, string> = {
  Brand: 'Marca e navegação',
  Text: 'Texto',
  Borders: 'Bordas',
  Surfaces: 'Superfícies',
  Selection: 'Seleção',
  Accents: 'Avisos e destaques',
};

/** The avatar pairs are named by their token. */
type Plain = Exclude<PaletteName, `avatar${string}`>;

export const paletteLabels: Record<Plain, Label> = {
  primary: ['Azul principal', 'Links, destaque e etapa atual'],
  support: ['Azul de apoio', 'Anel de foco'],
  green: ['Verde', 'Confirmação e contadores'],
  greenDark: ['Verde de destaque', 'Texto verde'],
  nav: ['Fundo do menu', 'Menu lateral'],
  navActive: ['Item ativo do menu', 'A tela em que a pessoa está'],
  listStages: ['Lista de etapas', 'Ícone de uma lista por etapas'],
  listBoard: ['Quadro', 'Ícone do formato quadro'],
  listOwner: ['Responsável', 'Ícone de uma lista por pessoa'],
  listRecent: ['Recentes', 'Ícone de uma lista por data'],
  listTable: ['Tabela', 'Ícone do formato tabela e linhas de arraste'],
  listPeople: ['Pessoas', 'Ícone de uma lista de pessoas'],
  ink: ['Texto', 'Texto principal e botão cheio'],
  inkSoft: ['Texto suave', 'Itens de menu e títulos de bloco'],
  inkMuted: ['Texto secundário', 'Subtítulos e apoio'],
  inkTertiary: ['Texto terciário', 'Ícones e dicas de campo, nunca um texto necessário'],
  line: ['Borda clara', 'Painéis, tabelas e divisões'],
  lineNormal: ['Borda', 'Campos e botões em contorno'],
  lineStrong: ['Borda forte', 'Interruptor desligado e alças'],
  elevated: ['Camada alta', 'Menus, janelas e cartões'],
  active: ['Preenchimento ativo', 'Opções e filtros ativos'],
  surface: ['Superfície', 'Painéis e cartões'],
  surfaceSubtle: ['Superfície suave', 'Moldura de um grupo e cabeçalhos'],
  surfaceCanvas: ['Fundo da página', 'Atrás de tudo'],
  surfaceSunken: ['Superfície rebaixada', 'Trilhos, contadores e pílulas'],
  selection: ['Seleção', 'Item escolhido ou sob o cursor'],
  controlRaised: ['Controle em relevo', 'A opção ativa de um controle segmentado'],
  infoBg: ['Fundo de informação', 'Aviso informativo e dia escolhido'],
  infoBorder: ['Borda de informação', 'Contorno de um aviso informativo'],
  warningBorder: ['Borda de atenção', 'Contorno de um aviso de atenção'],
  errorBorder: ['Borda de erro', 'Botão destrutivo'],
  errorHover: ['Erro sob o cursor', 'Botão destrutivo sob o cursor'],
  plum: ['Ameixa', 'Ilustrações e gráficos'],
  coral: ['Coral', 'Ilustrações e gráficos'],
  lime: ['Amarelo', 'Estrelas, ilustrações e gráficos'],
};

export const detailLabels: Record<DetailName, Label> = {
  hover: ['Sob o cursor', 'Linha ou célula sob o cursor'],
  menuActive: ['Item de menu ativo', 'Item destacado dentro de um menu'],
  inkFaint: ['Tinta apagada', 'Dias de outro mês, alças e estrelas vazias'],
  tintSoft: ['Véu suave', 'Linhas sobre qualquer superfície'],
  tint: ['Véu', 'Preenchimento sobre qualquer superfície'],
  tintStrong: ['Véu forte', 'O mesmo, sob o cursor'],
  floating: ['Botão flutuante', 'Botões sobre o conteúdo em tela estreita'],
  balloon: ['Balão recebido', 'Mensagem de outra pessoa'],
  balloonOwn: ['Balão próprio', 'Mensagem de quem está usando'],
  danger: ['Perigo', 'O botão que exclui'],
  dangerInk: ['Texto sobre perigo', 'O nome do botão que exclui'],
  trash: ['Lixeira', 'Limpar o que passou do prazo'],
  bar: ['Barra de seleção', 'Fundo da barra, igual nos dois temas'],
  barLine: ['Linha da barra', 'Bordas e botões da barra de seleção'],
  barInk: ['Texto da barra', 'Texto e ícones da barra de seleção'],
};

export const stateUses: Record<StateName, string> = {
  overdue: 'Passou do prazo',
  today: 'É para hoje',
  future: 'Ainda vai chegar',
  noTask: 'Falta definir algo',
  won: 'Terminou bem. As cores de hoje',
  lost: 'Terminou sem sucesso. As cores de atrasado',
  error: 'Algo falhou. As cores de atrasado',
};
