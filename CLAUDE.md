# Regras para o assistente

Projeto criado a partir de um template multi-tenant: NestJS (`apps/api`), Next.js (`apps/web`) e Postgres. Leia `README.md` antes de começar; `docs/multi-tenant.md` antes de mexer em dados; `docs/seguranca.md` antes de mexer em `auth`, `access`, `crypto` ou `oauth`.

## Regras

- **Nenhuma regra no front.** Permissão, validação e cálculo ficam na API. A tela mostra o que a API responde (`permissions`, `canRemove`, `fieldMessages`). A web importa só de `@app/shared/web`.
- **Toda tabela de negócio** tem `tenant_id` e, na migração, `SELECT enable_tenant_rls('tabela')`. O acesso é sempre por `TenantDatabase.withTenant`. `AuthDatabase` é só de autenticação, OAuth e manutenção.
- **Toda rota** tem exatamente um entre `@Public`, `@SessionOnly` e `@Requires(ação, recurso)`. `@Public` em rota nova exige um motivo. Ação sensível leva `@StepUp()`.
- **SQL direto** só com `$queryRaw` e valores como parâmetros. Nunca `$queryRawUnsafe` nem texto montado: injeção atravessa tenants.
- **Corpos** passam por `ZodPipe` com um schema de `packages/shared`. Erros saem como `ApiError`.
- **Visual** só com os tokens de `packages/ui-tokens` e os componentes de `/design-system`. Nada de cor solta (o lint recusa). Falta um componente? Crie no design system e use de lá.
- **Idioma:** tela, e-mail e documentação em português do Brasil. Código, nomes e comentários em inglês. O comentário diz o porquê.
- **Segredos** nunca em código, log ou resposta. Não mostre o conteúdo do `.env`.
- Faça o mais simples que resolve. Sem dependência nova sem necessidade.

## Testes

- Durante o trabalho, rode só os testes do que mudou:
  `pnpm --filter api test --selectProjects unit <arquivo>` ou `--selectProjects e2e <arquivo>`; na web, `pnpm --filter web test <arquivo>`; no navegador, `pnpm build:e2e` e depois `pnpm --filter e2e test:e2e <arquivo>`.
- No fim, uma vez, tudo: `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm test` e `pnpm test:e2e`.
- **Nunca enfraqueça um teste de segurança** (isolamento, acesso, sessão, OAuth) para ele passar. Se falhou, o defeito está no código. Se a regra mudou mesmo, pergunte antes.
- Módulo novo tem teste de isolamento entre dois tenants e de cada papel.

## Cuidados

- Não edite uma migração já aplicada em produção: crie outra.
- Não afrouxe `same-site.ts`, `access.guard.ts`, a CSP ou os limites de `rate-limit.service.ts` para resolver um erro.
- Mudou rota, variável de ambiente ou regra de segurança? Atualize `docs/` e `.env.example` na mesma mudança.
