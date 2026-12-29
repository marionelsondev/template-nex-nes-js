import { phoneQuery } from '@app/ui-tokens';
import { compactQuery } from '@/lib/sidebar';

/**
 * What the components use and no token names. `design-system.test.tsx` reads the components and
 * fails when a duration, a curve, a width or a stroke here is not the one they have.
 */

export const durations = [
  { ms: 90, use: 'Nomes do menu lateral ao recolher' },
  { ms: 100, use: 'Janelas, menus e listas ao abrir e fechar' },
  { ms: 120, use: 'Dica dentro do campo de busca' },
  { ms: 130, use: 'Véu atrás do menu lateral aberto por cima' },
  { ms: 135, use: 'Nomes do menu lateral ao abrir' },
  { ms: 150, use: 'Aviso temporário e painel de leitura' },
  { ms: 200, use: 'Controle segmentado, barra de seleção e folha ao fechar' },
  { ms: 240, use: 'Largura do menu lateral e véu das folhas' },
  { ms: 280, use: 'Fundo que segue o cursor na barra de seleção' },
  { ms: 300, use: 'Troca de tema' },
  { ms: 320, use: 'Folha que sobe da base em tela estreita' },
  { ms: 500, use: 'Cálculos do rodapé da tabela' },
];

export const curves = [
  { value: 'cubic-bezier(0.4, 0, 0.2, 1)', use: 'Padrão: cores, menus e barras' },
  { value: 'cubic-bezier(0.22, 0.8, 0.25, 1)', use: 'Menu lateral e folha ao abrir' },
  { value: 'cubic-bezier(0.4, 0, 0.9, 0.6)', use: 'Folha ao fechar' },
  { value: 'ease-out', use: 'O que aparece' },
  { value: 'ease-in', use: 'O que some' },
  { value: 'ease-in-out', use: 'Troca de tema' },
];

/** The variants of width of the components, and the questions of the app. */
export const breakpoints = [
  { name: 'phone:', query: phoneQuery, use: 'Tela estreita: menus e janelas viram folhas' },
  { name: 'compactQuery', query: compactQuery, use: 'O menu lateral vira um trilho de ícones' },
  { name: 'pointer-coarse:', query: '(pointer: coarse)', use: 'Toque: alvos de 40 px ou mais' },
  {
    name: 'min-[460px]:',
    query: '(width >= 460px)',
    use: 'Atalhos ao lado do mês no painel de data',
  },
  { name: 'sm:', query: '(width >= 40rem)', use: 'Botões lado a lado na janela de confirmação' },
  { name: 'md:', query: '(width >= 48rem)', use: 'Quebra de linha dos textos de alerta' },
  { name: '2xl:', query: '(width >= 96rem)', use: 'Aviso temporário ao lado da barra de seleção' },
];

/** Of every icon, in `globals.css`. */
export const iconStroke = 1.65;
/** In px. */
export const iconSizes = [
  { px: 12, use: 'Dentro de botões mínimos' },
  { px: 14, use: 'Menus, filtros e campos' },
  { px: 16, use: 'Padrão: menu lateral, botões e avisos' },
  { px: 20, use: 'Blocos coloridos e toque' },
];
