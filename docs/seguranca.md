# Segurança

O que protege cada parte, como operar e o que falta. O código está em `apps/api/src`, nas pastas `auth`, `access`, `crypto` e `oauth`.

## Ameaças e proteções

### Roubo de sessão

- O cookie tem 256 bits aleatórios, `HttpOnly`, `SameSite=Lax` e, com https, `Secure` e prefixo `__Host-`. O banco guarda só o SHA-256: quem lê a tabela não entra como ninguém.
- A sessão termina com 7 dias sem uso ou 30 dias no total. Encerrar uma vale na hora, porque ela é lida no banco em cada requisição.
- O token muda no login, ao confirmar a identidade, ao trocar a senha, ao ligar ou desligar as duas etapas e ao trocar de organização.
- Trocar a senha e ligar ou desligar as duas etapas encerram as outras sessões. Redefinir a senha por e-mail encerra todas. Trocar ou redefinir a senha também encerra os aplicativos autorizados, até os que estavam sendo autorizados naquele momento. Encerrar só as sessões não encerra os aplicativos: eles são removidos em Configurações, Segurança.
- Redefinir a senha por e-mail também desvincula as contas externas. Quem criou a conta antes, por um provedor, com o e-mail de outra pessoa, perde o acesso. Trocar a senha em Configurações não desvincula: o aviso de vínculo diz para remover a conta externa.
- Um login que começou antes de uma dessas mudanças não termina com a prova antiga: a senha, a conta externa e as duas etapas são conferidas de novo, com a pessoa travada no banco, ao criar a sessão. Uma requisição lenta com um token já trocado é recusada e não recebe outro.

### Ataque a um login, cadastro ou redefinição em andamento

- Cada etapa vale 10 minutos e só continua no navegador que começou, por um cookie próprio. Um código interceptado sozinho não serve.
- O código de 6 números aceita 5 tentativas, somadas antes da conferência, e novo envio após 60 segundos.
- A conta só é criada depois do código: ninguém reserva o e-mail de outra pessoa.
- As respostas não dizem se o e-mail tem conta. O tempo também não: uma conta inexistente passa pelo mesmo cálculo de senha, e o e-mail sai depois da resposta.

### Senhas

- Argon2id com 64 MiB e 3 passagens, sobre um HMAC com `AUTH_PEPPER`, que fica fora do banco. Uma cópia do banco sem o pepper não permite testar senhas.
- De 8 a 128 caracteres, sem regras de composição. Senhas de vazamentos conhecidos são recusadas; só 5 caracteres do SHA-1 saem do servidor.
- Se o custo do hash subir, cada senha é atualizada no próximo login.

### Verificação em duas etapas

- Aplicativo autenticador (TOTP), com o segredo cifrado em AES-256-GCM. O mesmo código não funciona duas vezes.
- 10 códigos de recuperação de 60 bits, guardados como HMAC, de uso único.
- É pedida também no login por provedor.

### Login por provedor (Google e outro OpenID Connect)

- Código com PKCE, `state` e `nonce`, com a assinatura do `id_token` conferida. Os tokens do provedor não são guardados.
- A conta é achada por emissor e identificador, nunca só pelo e-mail. Uma conta existente só é vinculada sozinha quando o Google é o dono do endereço (`@gmail.com` ou Google Workspace). Nos outros casos, a pessoa entra como antes e vincula em Configurações.

### Outro site agindo pela pessoa (CSRF)

- Toda escrita precisa vir da própria origem (`Origin` e `Sec-Fetch-Site`) e só aceita JSON. Sem esses cabeçalhos, é recusada. Ficam de fora só `par`, `token`, `revoke` e `introspect`, que não leem cookies, e aplicativos com token próprio e sem cookie.

### Código de outra pessoa dentro da página

- Cada página recebe uma CSP com um nonce próprio (`apps/web/src/proxy.ts`): só rodam os scripts da web, e nada carrega de fora. Estilos aceitam `'unsafe-inline'`, porque o React escreve atributos `style`. `'unsafe-eval'` só existe em `next dev`.
- O texto formatado nunca vira HTML, nem o que é colado. Um link só abre `http`, `https`, `mailto` ou uma tela do app.
- `returnTo` só aceita uma tela do próprio site, conferida na web e na API.

### Dados de antes em outra aba

A sessão é do navegador inteiro. Quando a pessoa volta a uma aba, a web pergunta de novo quem está usando; se a pessoa ou a organização mudou em outra aba, a página recomeça do zero. Duas janelas lado a lado podem ficar diferentes até uma delas receber o foco.

### Tentativas em massa

Os limites ficam no Postgres, valem em todos os ambientes e para todos os servidores. Em IPv6, conta-se a rede /64.

| O quê                                     | Limite                                                                                                              |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Login                                     | 8 em 15 min por e-mail e IP; 60 por hora por e-mail; 50 em 10 min por IP                                            |
| Cadastro                                  | 20 por hora por IP                                                                                                  |
| Envio de código                           | 5 por hora por e-mail; 30 por hora por IP                                                                           |
| Conferência de código                     | 40 em 10 min por IP                                                                                                 |
| Segundo fator e confirmação de identidade | 10 em 15 min por pessoa, cada um; na confirmação, os acertos também contam                                          |
| Troca de senha                            | 10 por hora por pessoa                                                                                              |
| Login por provedor                        | 60 em 10 min por IP                                                                                                 |
| Convites                                  | 60 por hora por organização e por quem convida; 5 por hora por e-mail convidado; ver e aceitar, 40 em 10 min por IP |
| Rotas do protocolo OAuth                  | 300 por minuto por IP                                                                                               |

### Navegador aberto por outra pessoa

As ações marcadas com SU em [`api.md`](api.md) pedem identidade confirmada nos últimos 10 minutos: a senha; sem senha, o autenticador; sem nenhum dos dois, o provedor. Autorizar um aplicativo também pede, porque esse acesso dura mais que a sessão; a pessoa é avisada por e-mail.

### Rota esquecida aberta

O `AccessGuard` é global e fechado: uma rota sem `@Public`, `@SessionOnly` ou `@Requires` é recusada.

### Descoberta tardia

`security_events` registra logins, falhas, trocas e aplicativos. A API só inclui e lê. A pessoa vê os seus (`GET /api/me/events`): os 50 mais novos e, à parte, as 10 últimas falhas, para que tentativas de estranhos não escondam o resto. Ela recebe e-mail nas mudanças importantes. O log da API omite cookies, tokens e a query dos endereços.

## Servidor OAuth 2.0

Para outros programas usarem a API em nome de uma pessoa. O administrador cadastra o aplicativo em Configurações. O emissor é a `WEB_URL`.

| Rota                                             | Uso                                                             |
| ------------------------------------------------ | --------------------------------------------------------------- |
| `GET /.well-known/oauth-authorization-server`    | endereços e recursos do servidor (RFC 8414)                     |
| `GET /.well-known/oauth-protected-resource`      | dados da API (RFC 9728)                                         |
| `POST /api/oauth/par`                            | envia o pedido e recebe `request_uri`, que vale 90 s (RFC 9126) |
| `GET /api/oauth/authorize?client_id&request_uri` | abre no navegador; a pessoa entra e decide em até 10 min        |
| `POST /api/oauth/token`                          | `authorization_code` ou `refresh_token`                         |
| `POST /api/oauth/revoke`                         | com o refresh token, encerra a autorização inteira (RFC 7009)   |
| `POST /api/oauth/introspect`                     | só aplicativo confidencial, só os próprios tokens (RFC 7662)    |

Os `POST` usam `application/x-www-form-urlencoded`. Aplicativo público envia `client_id`; confidencial usa HTTP Basic com o segredo.

- **Obrigatórios:** PAR, PKCE com S256 e DPoP (RFC 9449). Um token copiado não funciona sem a chave privada do aplicativo. Cada prova DPoP vale 60 segundos e uma vez.
- **Endereço de retorno:** texto idêntico ao cadastrado. Só a porta de `http://127.0.0.1` e `http://[::1]` pode variar.
- **Prazos:** código, 60 segundos; token de acesso, 5 minutos; refresh token, 14 dias sem uso; autorização, 90 dias.
- **Reuso:** repetir um código ou um refresh token encerra a autorização.
- **Alcance:** só a organização que cadastrou o aplicativo, só rotas com `@AllowApps`, só o que o papel da pessoa permite naquele momento. Se a organização exige duas etapas, só serve uma autorização dada por quem as usou no login; isso é conferido em cada requisição.
- **Não existem:** Bearer simples, implicit, `client_credentials`, cadastro dinâmico e OpenID Connect (`id_token`).

### Exemplo completo de cliente

Cadastre um aplicativo **público** com o retorno `http://127.0.0.1:7777/callback` e as permissões `profile:read` e `items:read`. Depois: `npm install jose` e `node cliente.mjs <client_id>`.

```js
// cliente.mjs: node cliente.mjs <client_id>  (aplicativo público, com o endereço de retorno abaixo)
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';

const issuer = process.env.ISSUER ?? 'http://localhost:3400';
const clientId = process.argv[2];
const redirectUri = 'http://127.0.0.1:7777/callback';
const sha256 = (text) => createHash('sha256').update(text).digest('base64url');

// 1. A chave do aplicativo. Os tokens só funcionam com ela: guarde-a junto com o refresh token.
const { privateKey, publicKey } = await generateKeyPair('ES256');
const jwk = await exportJWK(publicKey);

/** Prova DPoP: uma nova para cada requisição. */
const proof = (method, url, accessToken) =>
  new SignJWT({
    htm: method,
    htu: url,
    jti: randomUUID(),
    ...(accessToken && { ath: sha256(accessToken) }),
  })
    .setProtectedHeader({ typ: 'dpop+jwt', alg: 'ES256', jwk })
    .setIssuedAt()
    .sign(privateKey);

async function post(path, form) {
  const url = `${issuer}/api/oauth/${path}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { DPoP: await proof('POST', url) },
    body: new URLSearchParams({ client_id: clientId, ...form }),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`${path}: ${body.error} (${body.error_description})`);
  return body;
}

// 2. PAR: o pedido vai direto ao servidor. O navegador só leva uma referência a ele.
const verifier = randomBytes(32).toString('base64url');
const state = randomUUID();
const { request_uri } = await post('par', {
  response_type: 'code',
  redirect_uri: redirectUri,
  scope: 'profile:read items:read',
  state,
  code_challenge: sha256(verifier),
  code_challenge_method: 'S256',
});

// 3. A pessoa abre este endereço (em até 90 segundos), entra e autoriza.
console.log(
  `Abra: ${issuer}/api/oauth/authorize?${new URLSearchParams({ client_id: clientId, request_uri })}`,
);
const answer = await new Promise((resolve) => {
  const server = createServer((request, response) => {
    const url = new URL(request.url, redirectUri);
    if (url.pathname !== '/callback') return response.writeHead(404).end();
    response.writeHead(200, { Connection: 'close' }).end('Pronto. Volte ao terminal.');
    server.close();
    resolve(url.searchParams);
  }).listen(7777, '127.0.0.1');
});
if (answer.get('state') !== state || answer.get('iss') !== issuer)
  throw new Error('Resposta de outro pedido');
if (answer.has('error')) throw new Error(answer.get('error'));

// 4. Troca do código (vale 60 segundos, uma vez) pelos tokens.
let tokens = await post('token', {
  grant_type: 'authorization_code',
  code: answer.get('code'),
  redirect_uri: redirectUri,
  code_verifier: verifier,
});

// 5. Chamada da API. O esquema é DPoP, não Bearer.
async function get(path) {
  const url = `${issuer}${path}`;
  const response = await fetch(url, {
    headers: {
      Authorization: `DPoP ${tokens.access_token}`,
      DPoP: await proof('GET', url, tokens.access_token),
    },
  });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}
console.log(await get('/api/me'));

// 6. Renovação. O refresh token antigo deixa de valer: grave o novo antes de seguir.
tokens = await post('token', { grant_type: 'refresh_token', refresh_token: tokens.refresh_token });
console.log(await get('/api/items'));
```

## Operação

As consultas abaixo usam o endereço de `DATABASE_URL_AUTH`.

### Trocar `AUTH_ENCRYPTION_KEYS`

Ela cifra os segredos dos autenticadores e os logins em andamento.

1. Gere uma chave: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.
2. Ponha a nova na frente, com vírgula: `AUTH_ENCRYPTION_KEYS=nova,antiga`. Reinicie a API.
3. O que for gravado daqui em diante usa a nova. O segredo de um autenticador é cifrado de novo na próxima vez que a pessoa usar um código dele.
4. Só retire a antiga quando nenhum registro a usar: `SELECT split_part(secret, '.', 2) AS chave, count(*) FROM totp_credentials GROUP BY 1`.

Sem a chave antiga, os códigos do autenticador dessas pessoas deixam de funcionar. Os códigos de recuperação continuam valendo.

### Perder `AUTH_PEPPER`

Todas as senhas e todos os códigos de recuperação deixam de funcionar. Não há como recuperar. Sessões abertas, autenticadores e login por provedor continuam. Cada pessoa precisa redefinir a senha por e-mail. Guarde uma cópia fora do servidor e separada do backup do banco. Não há troca gradual do pepper.

### Encerrar acessos

```sql
-- Bloquear uma pessoa: sessões e aplicativos param na hora. Para liberar, volte a null.
UPDATE users SET disabled_at = now() WHERE email = 'pessoa@example.com';

-- Encerrar as sessões e os aplicativos de uma pessoa, sem bloquear.
UPDATE sessions SET revoked_at = now() WHERE revoked_at IS NULL
  AND user_id = (SELECT id FROM users WHERE email = 'pessoa@example.com');
UPDATE oauth_grants SET revoked_at = now(), revoked_reason = 'operator' WHERE revoked_at IS NULL
  AND user_id = (SELECT id FROM users WHERE email = 'pessoa@example.com');
```

Sem o filtro de pessoa, os dois últimos encerram os acessos de todos.

### Ler `security_events`

```sql
SELECT e.created_at, e.type, e.ip, e.user_agent, e.details
FROM security_events e JOIN users u ON u.id = e.user_id
WHERE u.email = 'pessoa@example.com' ORDER BY e.created_at DESC LIMIT 100;
```

Procure `oauth_reuse_detected`, muitos `sign_in_failed` e `recovery_code_used`. Os eventos nunca são apagados e contêm IP: defina um prazo de guarda para o seu produto.

## Limites conhecidos

- Não há passkeys. Senha e código TOTP podem ser entregues a um site falso.
- Não houve auditoria externa.
- Aplicativos sem DPoP e PAR não conectam. É o caso da maioria dos clientes MCP hoje.
- Se a resposta de uma renovação se perder na rede, repetir o refresh token encerra a autorização. A pessoa autoriza de novo.
- O Google não prova um login recente. Na confirmação de identidade de quem só tem Google, isso não é conferido.
- Redefinir a senha mantém as duas etapas. Quem criou a conta antes, por um provedor, com o e-mail de outra pessoa e ativou as duas etapas perde o acesso, mas o dono do e-mail também não entra sem ajuda do operador.
- Cada senha conferida custa 64 MiB e passa por uma fila comum. Os limites contêm uma pessoa ou um IP; um ataque de muitos IPs precisa ser contido antes, no proxy.
- Os limites por e-mail podem atrasar a pessoa real durante um ataque: tanto o login quanto o envio de códigos.
- A conferência de senhas vazadas precisa da internet. Se o serviço não responde, a senha é aceita e o log avisa.
- Os limites por IP dependem do proxy correto na frente (veja o README).
- Não há "confiar neste dispositivo": o segundo fator é pedido em todo login.

## Comparação com o Better Auth

"10 vezes mais seguro" não é algo que se possa medir. O que se pode verificar é a tabela abaixo. A coluna do Better Auth foi lida no código da versão **1.7.14** (`better-auth` e `@better-auth/oauth-provider`). "Padrão" é o que vale sem configurar.

| Controle                                        | Este template                                   | Better Auth 1.7.14                                                                                                            |
| ----------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Hash de senha                                   | Argon2id, 64 MiB, com pepper fora do banco      | Padrão: scrypt (N=16384, r=16), sem pepper. A função pode ser trocada                                                         |
| Tamanho mínimo                                  | 8                                               | Padrão: 8. Configurável                                                                                                       |
| Senhas vazadas                                  | Ligado. Aceita se o serviço cair                | Plugin `haveIBeenPwned`. Recusa se o serviço cair                                                                             |
| Token de sessão no banco                        | SHA-256                                         | O próprio token. O cookie é assinado, então o token copiado não basta; com o plugin `bearer`, basta, salvo `requireSignature` |
| Duração da sessão                               | 7 dias sem uso, 30 no total                     | Padrão: 7 dias, renovados com o uso. Não encontramos limite total. Configurável                                               |
| Cookie                                          | `HttpOnly`, `Lax`, `Secure`, `__Host-`          | Padrão: os mesmos, com `__Secure-`. Aceita subdomínios, se configurado                                                        |
| CSRF                                            | `Origin` e `Sec-Fetch-Site` em toda a API       | `Origin` com cookie e `Sec-Fetch-*` no primeiro login, só nas rotas dele. Pode ser desligado                                  |
| Limite de tentativas                            | No Postgres, sempre ligado, por IP e por conta  | Padrão: só em produção, em memória, por IP e rota (login: 3 em 10 s). Aceita banco ou outro armazenamento comum               |
| E-mail já cadastrado                            | Cadastro, login e redefinição não revelam       | Padrão: o cadastro avisa. Com `requireEmailVerification` ou sem login automático, não                                         |
| Confirmação de e-mail                           | Antes de criar a conta                          | Padrão: não exige. Configurável                                                                                               |
| Redefinição de senha                            | Código preso ao navegador, 10 min, 5 tentativas | Link de uso único, 1 h. No banco sem hash por padrão; `storeIdentifier` muda                                                  |
| Sessões após redefinir                          | Todas encerradas, sempre                        | Só com `revokeSessionsOnPasswordReset`                                                                                        |
| Código TOTP repetido                            | Recusado                                        | Não encontramos registro de código já usado                                                                                   |
| Tentativas do segundo fator                     | 5 por login, 10 em 15 min por pessoa            | **Equivalente:** 5 por login, bloqueio de 15 min após 10 erros                                                                |
| Segundo fator no login por provedor             | Pedido                                          | O plugin age no login por senha, usuário ou telefone, não no do provedor                                                      |
| Confirmar identidade                            | 10 min, em ações sensíveis                      | Senha atual para trocar a senha; sessão criada há menos de 1 dia para algumas ações. Configurável                             |
| Vínculo automático por e-mail                   | Só se o Google for dono do endereço             | Padrão: provedor e conta local com e-mail verificado. Pode ser desligado                                                      |
| Tokens do provedor                              | Não são guardados                               | Guardados; cifrados só com `encryptOAuthTokens`                                                                               |
| Rotação da chave de cifra                       | Várias chaves                                   | **Equivalente:** `BETTER_AUTH_SECRETS` com versões                                                                            |
| Isolamento no banco                             | Três papéis e RLS                               | Uma conexão, a que você der. O plugin `organization` tem membros e convites; isolar os dados de negócio fica com você         |
| OAuth: PKCE S256, `iss`, tokens com hash, reuso | Obrigatórios; o reuso encerra a autorização     | **Equivalente** por padrão. PKCE pode ser dispensado por cliente confidencial                                                 |
| OAuth: DPoP                                     | Obrigatório                                     | Suportado; exigido por cliente ou recurso, se configurado                                                                     |
| OAuth: PAR                                      | Obrigatório                                     | Sem rota própria; há um ponto de extensão (`requestUriResolver`)                                                              |
| OAuth: prazos                                   | Código 60 s, acesso 5 min                       | Padrão: código 10 min, acesso 1 h. Configurável                                                                               |
| OAuth: compatibilidade                          | Só clientes com PAR e DPoP                      | **À frente:** OpenID Connect, `client_credentials`, `private_key_jwt`, cadastro dinâmico e plugin MCP                         |
| Resposta de renovação perdida                   | Encerra a autorização                           | **À frente:** tolerância opcional (`refreshTokenReuseInterval`)                                                               |
| Passkeys                                        | Não há                                          | **À frente:** pacote oficial `@better-auth/passkey` (existe na mesma versão; não lemos o código)                              |
| Dispositivo confiável                           | Não há                                          | **À frente em conforto:** opcional, 30 dias                                                                                   |
| Outros métodos                                  | Senha, Google e um OpenID Connect               | **À frente:** link mágico, telefone, usuário, dezenas de provedores e plugins                                                 |
| Maturidade                                      | Código novo, sem auditoria nem uso amplo        | **À frente:** projeto público, com muito mais uso e revisão                                                                   |

Aqui os padrões são mais rígidos e quase não há como afrouxá-los por configuração. Boa parte da diferença some com um Better Auth bem configurado. Em troca, um defeito neste código tem menos gente procurando por ele.
