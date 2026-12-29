# Template

Ponto de partida para sistemas web com vários clientes (multi-tenant). API em NestJS, web em Next.js e Postgres.

**O que já vem pronto**

- Conta: cadastro com confirmação por e-mail, login, redefinição de senha, verificação em duas etapas, sessões, Google e outro provedor OpenID Connect.
- Organizações: criação, troca, membros, papéis e convites. Os dados são isolados no banco ([docs/multi-tenant.md](docs/multi-tenant.md)).
- Servidor OAuth 2.0, para outros programas usarem a API ([docs/seguranca.md](docs/seguranca.md)).
- Design system, com temas claro e escuro, em `/design-system`.
- Um módulo de exemplo (`items`), testes e imagens Docker.

As rotas estão em [docs/api.md](docs/api.md).

## Começar

Precisa de Node 24.19 ou mais novo e pnpm (`corepack enable`). O Docker é opcional.

```sh
pnpm install
pnpm run setup       # cria o .env com segredos próprios
pnpm db              # Postgres local; deixe aberto e siga em outro terminal
pnpm db:migrate
pnpm dev
```

Abra http://localhost:3400. Sem SMTP, os códigos enviados por e-mail aparecem no log da API.

## Transformar em um produto

1. `pnpm run setup --name "Meu Produto"` troca o nome em `packages/shared/src/brand.ts`, no `package.json` e no `docker-compose.yml`. Ajuste a `description` de `brand.ts` à mão.
2. Troque o símbolo e o ícone em `apps/web/public/brand/`. As cores ficam em `packages/ui-tokens/src/palette.ts`. A fonte FT Polar é comercial e não vai no Git: se a sua licença cobre o novo produto, copie os três arquivos `.woff2` para `apps/web/public/fonts/ft-polar/`; sem eles, a web usa Inter.
3. Apague `TEMPLATE_DEMO` do `.env`. Sem ela, todas as telas do app pedem login. O selo "Template" ao lado do símbolo está em `apps/web/src/components/layout/sidebar.tsx` e `apps/web/src/components/design-system/shell.tsx`.
4. Apague as telas de exemplo:
   - em `apps/web/src/app/(app)/`: `board`, `groups`, `inbox`, `insights`, `records` e `tasks`; refaça `home`;
   - em `apps/web/src/components/layout/`: as linhas delas em `nav-config.ts`, `counters` em `sidebar.tsx`, `found` em `search-entries.tsx` e, no teste `app-shell.test.tsx`, as rotas e a busca por um registro;
   - as peças delas, em `apps/web/src/components/screens/`, e os dados, em `apps/web/src/mock/`. O `/design-system` mostra parte dessas peças. Para apagar tudo, tire também, em `apps/web/src/components/design-system/`: `screen-samples.tsx`, as seções `graficos` e `telas` de `sections.ts`, os itens `screens/...` de `library.ts` e de `design-system.test.tsx`, e o uso de `@/mock` em `app-samples.tsx` e `base-samples.tsx`. As duas seções também saem de `apps/web/src/app/design-system/page.tsx`.
5. Apague o módulo `items`:
   - `apps/api/src/items/` e `ItemsModule` em `apps/api/src/app.module.ts`;
   - a linha `items` em `apps/api/src/access/policy.ts`;
   - os textos `items:*` em `apps/api/src/oauth/scopes.ts` e `apps/web/src/lib/labels.ts`;
   - `ITEM_STATUSES`, `ItemStatus` e os escopos `items:*` em `packages/shared/src/vocabulary.ts`, e a última seção de `packages/shared/src/tenants.ts`;
   - o modelo `Item` e o campo `items` de `Tenant` em `apps/api/prisma/schema.prisma`, com uma migração (veja abaixo);
   - os testes que o usam: `grep -rln "item" apps/api/src apps/api/test packages/shared/src e2e --include=*.ts --exclude-dir=node_modules --exclude-dir=generated`. Os testes de isolamento devem passar a usar uma tabela sua, não sumir.

## Criar um módulo

O exemplo completo é `apps/api/src/items/`. Para um módulo `orders`:

1. **Tabela.** Em `schema.prisma`, crie o modelo com `tenantId String @map("tenant_id") @db.Uuid`, a relação com `Tenant` e um índice que comece por `tenantId`.
2. **Migração.** Com o banco aberto:
   ```sh
   pnpm --filter api db:migrate:dev --create-only --name criar_orders
   ```
   No fim do arquivo criado, acrescente `SELECT enable_tenant_rls('orders');`. Depois rode `pnpm db:migrate` e `pnpm --filter api db:generate`.
3. **Contrato.** Em `packages/shared/src/`, o schema zod do corpo e o tipo da resposta. Exporte em `index.ts` e, só os tipos, em `web.ts`.
4. **Service.** Todo acesso passa por `TenantDatabase.withTenant`.
5. **Controller.** Cada rota com `@Requires('read', 'orders')` ou outra ação. Com `@AllowApps('orders:read')` para abrir a aplicativos OAuth: o escopo entra em `vocabulary.ts` e os textos em `apps/api/src/oauth/scopes.ts` e `apps/web/src/lib/labels.ts`. Com `@StepUp()` se for sensível.
6. **Política.** `orders` em `Resource` e em `POLICY`, em `apps/api/src/access/policy.ts`.
7. **Registro.** O módulo em `apps/api/src/app.module.ts`.
8. **Teste.** Em `apps/api/test/e2e/`: um tenant não lê nem altera os dados do outro, e cada papel faz só o que pode.

## Produção

- **https obrigatório.** Com `NODE_ENV=production`, a API não inicia sem `WEB_URL` em https, `SMTP_URL` e `EMAIL_FROM`. O `pnpm run setup` grava `development`: troque.
- **Um proxy reverso na frente da web** (Traefik, Nginx, Cloudflare Tunnel). Ele precisa acrescentar o IP do visitante ao fim de `X-Forwarded-For` e enviar `X-Forwarded-Proto: https`.
- **Nunca publique a porta da API nem a da web.** Quem chega direto escreve o `X-Forwarded-For` que quiser e escapa dos limites por IP. O `docker-compose.yml` só abre a web e o banco para a própria máquina.
- Com mais de um proxy que acrescenta o IP, ajuste `TRUSTED_PROXY_HOPS`.
- **Segredos.** Gere outros para produção. A API não deve receber `DATABASE_URL_MIGRATIONS`: só a etapa de migração.
- **Backup.** Além do banco, guarde `AUTH_PEPPER` e `AUTH_ENCRYPTION_KEYS`, em outro lugar. Sem o pepper, todas as senhas se perdem.
- **Banco próprio.** Crie os papéis com `docker/postgres/roles.sql` e, no banco novo, rode `docker/postgres/database.sql`.
- `API_INTERNAL_URL` é gravada no `next build`. Mudar depois exige novo build. `pnpm test:e2e` compila a web para a API dos testes: rode `pnpm build` depois dele, antes de publicar.
- `pnpm docker:up` sobe tudo em contêineres: banco, migração, API e web. Antes, deixe o `.env` pronto para produção: a imagem da API não tem as dependências do modo `development`.

Rotação de chaves, bloqueio de pessoas e leitura de eventos: [docs/seguranca.md](docs/seguranca.md#operação).

## Comandos

| Comando                                      | O que faz                                                           |
| -------------------------------------------- | ------------------------------------------------------------------- |
| `pnpm run setup`                             | cria o `.env`; com `--name`, troca o nome do produto                |
| `pnpm db`                                    | Postgres local, sem Docker, com os dados em `.data/postgres`        |
| `pnpm db:migrate`                            | aplica as migrações                                                 |
| `pnpm dev`                                   | API (3401) e web (3400), recarregando a cada mudança                |
| `pnpm build`                                 | compila tudo                                                        |
| `pnpm lint`, `pnpm typecheck`, `pnpm format` | qualidade do código                                                 |
| `pnpm test`                                  | testes da API, da web e dos pacotes; sobe um Postgres próprio       |
| `pnpm test:e2e`                              | testes no navegador, com Playwright; sobe API, web e banco próprios |
| `pnpm docker:up`, `pnpm docker:down`         | sobe e encerra tudo em contêineres                                  |

## Pastas

| Pasta                          | Conteúdo                                                    |
| ------------------------------ | ----------------------------------------------------------- |
| `apps/api/src/access`          | quem pode chamar cada rota: guard, decoradores e política   |
| `apps/api/src/auth`, `account` | login, sessões, duas etapas, provedores e a conta da pessoa |
| `apps/api/src/oauth`           | servidor OAuth 2.0                                          |
| `apps/api/src/tenants`         | organizações, membros e convites                            |
| `apps/api/src/database`        | os dois acessos ao banco e o isolamento                     |
| `apps/api/src/items`           | módulo de exemplo                                           |
| `apps/api/prisma`              | schema e migrações                                          |
| `apps/web/src/app`             | telas                                                       |
| `apps/web/src/components`      | componentes; as telas de exemplo ficam em `screens`         |
| `apps/web/src/mock`            | dados das telas de exemplo                                  |
| `packages/shared`              | contratos e listas usados pela API e pela web               |
| `packages/ui-tokens`           | cores, tipografia e medidas                                 |
| `packages/config`              | ESLint, Prettier e TypeScript                               |
| `docker`                       | papéis e permissões do Postgres                             |
| `e2e`                          | testes no navegador                                         |
