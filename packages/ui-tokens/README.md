# @app/ui-tokens

Os temas claro e escuro do template usam uma escala visual compartilhada. As cores, medidas e famílias
tipográficas ficam em TypeScript (`src/`). O build gera o CSS do Tailwind.

- `palette.ts`: paleta com nomes semânticos (`primary`, `ink-muted`, `line`, `surface-canvas`...).
- `color.ts`, `details.ts`, `stage-tones.ts`: contas de cor, detalhes de cada tema e os tons das etapas e etiquetas.
- `states.ts`: estados com texto e fundo (`overdue`, `today`, `future`, `noTask`; `won`, `lost` e `error` repetem os pares de `today` e `overdue`).
- `typography.ts`, `layout.ts`: escala tipográfica, raios, espaçamentos, sombras, cores de gráfico.
- `theme.ts`: papéis do shadcn/ui (`background`, `primary`, `ring`...) apontando para a paleta por nome.
- `contrast-pairs.ts` + `contrast.test.ts`: todos os pares texto/fundo usados na interface, com AA (4,5:1) exigido por teste. Par novo na interface entra na lista.
- `css.ts`: `buildTokensCss()`. O `pnpm build` grava `dist/tokens.css`.

## Aparência

A opção Auto acompanha a preferência do sistema por CSS. Claro e Escuro usam o atributo
`data-theme` no elemento `html`. A aplicação salva essa preferência no navegador em
`app.theme` e sincroniza as abas abertas. Os testes de contraste cobrem os dois temas.

## Fontes

O corpo usa FT Polar a 13 px, peso 400 e altura de linha de 1,4. No telefone as mesmas classes têm
outros tamanhos (`phoneTypeScale`, em `typography.ts`): o corpo passa a 15 px. Os trechos de código usam Space Mono.
A aplicação serve os arquivos da própria origem: `FTPolar-Regular.woff2`, `FTPolar-Medium.woff2` e
`FTPolar-Bold.woff2`, em `apps/web/public/fonts/ft-polar/`. A fonte é comercial, então eles não vão no Git: copie-os antes do build.
Sem esses arquivos, a web usa as fontes instaladas e Inter como reserva.

## Uso

- Web: `globals.css` importa `@app/ui-tokens/tokens.css`. Nos componentes, só classes do tema: `bg-primary`, `text-ink-muted`, `border-line`, `bg-state-overdue-bg text-state-overdue`, `text-h1`, `rounded-pill`, `shadow-dialog`. Hexadecimal solto é recusado pela regra `app/no-raw-color` (`@app/config/eslint/no-raw-color`).
- Gráficos (Recharts): `colorVar('primary')` devolve `var(--color-primary)` e acompanha o tema. Os valores estáticos de `palette` e `chartColors` são do tema escuro.
- Para mudar uma cor: edite `src/`, rode `pnpm --filter @app/ui-tokens build` e confira o teste de contraste.
