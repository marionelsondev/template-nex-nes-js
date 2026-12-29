# Multi-tenant

Cada cliente é um **tenant** (na tela, "organização"). Uma pessoa pode participar de várias. Todos os dados ficam no mesmo banco, separados pela coluna `tenant_id`.

## Três papéis no banco

| Papel         | Quem usa                                    | O que alcança                                                         |
| ------------- | ------------------------------------------- | --------------------------------------------------------------------- |
| `app_owner`   | só as migrações (`DATABASE_URL_MIGRATIONS`) | é dono das tabelas; a API nunca recebe esta senha                     |
| `app_runtime` | código de negócio (`TenantDatabase`)        | tabelas de negócio, sempre com RLS; não lê senhas, sessões nem tokens |
| `app_auth`    | autenticação e OAuth (`AuthDatabase`)       | contas, credenciais, sessões e OAuth; não lê as tabelas de negócio    |

A API não inicia se um dos dois papéis dela for superusuário, ignorar RLS, for dono das tabelas ou tiver qualquer permissão nas tabelas do outro (`database/roles.ts`).

## Duas camadas de isolamento

1. **Prisma** (`database/tenant-extension.ts`). Toda operação em um modelo com `tenantId` recebe o tenant da transação. Fora de `withTenant` ela falha, e um registro não muda de tenant.
2. **Postgres (RLS)**. `withTenant` abre uma transação e grava nela `app.tenant_id`. A política da tabela só mostra e só aceita linhas desse tenant. Ela cobre o que a primeira não vê: `include`, gravações aninhadas e SQL direto. Sem tenant, a consulta volta vazia.

Toda tabela de negócio precisa de `SELECT enable_tenant_rls('tabela')` na migração. Sem essa linha a API não tem permissão na tabela, e o esquecimento aparece no primeiro uso. Para históricos, `enable_tenant_rls('tabela', true)` permite só ler e incluir.

```ts
// Não há filtro de tenant para lembrar.
await this.db.withTenant((tx) => tx.item.findMany());
```

`forTenant` faz o mesmo quando o tenant não vem da requisição (uma tarefa agendada). `forPerson` mostra só as organizações da própria pessoa; com um tenant em uso, as outras dela também não aparecem.

## Como o tenant da requisição é escolhido

- **Navegador:** a sessão guarda a organização em uso, trocada em `POST /api/tenants/:id/activate`. Se não houver, ou se a pessoa saiu dela, vale a mais antiga de que participa.
- **Aplicativo OAuth:** é sempre a organização que cadastrou o aplicativo.

O `AccessGuard` lê a participação e o papel da pessoa em cada requisição: uma remoção ou um papel novo valem na hora. O tenant nunca vem do corpo, da query ou de um cabeçalho.

## Papéis da pessoa

A política inteira está em `apps/api/src/access/policy.ts`. O que não está nela é recusado.

|                                 | Proprietário | Administrador            | Membro |
| ------------------------------- | ------------ | ------------------------ | ------ |
| Alterar a organização           | sim          | sim                      | não    |
| Convidar, trocar papel, remover | sim          | sim, menos proprietários | não    |
| Cadastrar e excluir aplicativos | sim          | sim                      | não    |
| Ver os membros                  | sim          | sim                      | sim    |
| Módulo de exemplo (itens)       | sim          | sim                      | sim    |

- Ninguém dá um papel maior que o seu: só um proprietário cria outro.
- A organização sempre tem ao menos um proprietário. As mudanças de membros travam a linha do tenant, então dois proprietários não saem ao mesmo tempo. Convites, aplicativos e alterações da organização esperam a mesma trava e leem o papel de novo: um pedido feito durante a remoção da pessoa é recusado.
- Quem sai perde os aplicativos que autorizou nela, que não voltam com um novo convite, e os convites pendentes que enviou. Quem passa a um papel menor perde os convites que já não poderia enviar.
- Com a verificação em duas etapas exigida, só entra quem a usou no login, e só servem os aplicativos autorizados assim. Isso é conferido em cada requisição. Ao ligar a exigência, os aplicativos já autorizados são desconectados.
- Mudanças em membros, convites, aplicativos e na organização ficam em `audit_logs`, que a API não altera nem apaga.

## Convites

O link é `WEB_URL/invite#<token>` e vale 7 dias, uma vez. O banco guarda só o SHA-256 do token. Só aceita quem entrou com o e-mail convidado, mesmo que o link seja repassado. Um convite novo para o mesmo e-mail cancela o anterior, mesmo quando os dois são enviados juntos.

## O que isto não protege

- **Injeção de SQL no código de negócio.** Quem executa SQL como `app_runtime` pode escolher `app.tenant_id` e ler outro tenant. A RLS protege contra o filtro esquecido, não contra isso. A proteção são os parâmetros do Prisma: use `$queryRaw` com `${valor}`, nunca `$queryRawUnsafe` com texto montado. As credenciais continuam fora do alcance.
- **Tabelas de `app_auth`.** Elas não têm RLS por tenant. O código em `oauth/` filtra pelo dono em cada consulta.
- **Fora do Postgres.** Cache, arquivos e filas novos precisam levar o tenant na chave.
- **Consumo.** Um tenant pode deixar o banco lento para os outros. Só há limite de tempo por consulta (30 s no código de negócio).
- **Quem tem a senha de superusuário** do banco vê tudo.
