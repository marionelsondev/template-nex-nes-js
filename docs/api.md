# Rotas da API

O navegador fala só com o domínio da web (`WEB_URL`); o Next repassa `/api/*` para o NestJS. Corpos e respostas em JSON, com os tipos de `packages/shared`. Todo erro tem o formato `ApiErrorBody` (`code` estável e `message` pronta para mostrar), menos nas rotas do protocolo OAuth, que seguem a RFC 6749.

Toda escrita precisa vir da própria web (`Origin` ou `Sec-Fetch-Site`) e com corpo em JSON; senão, responde `403 cross_site_request` ou `400`. Um aplicativo OAuth, sem cookie, não passa por essa conferência de origem. Ele só alcança `GET /api/me`, `GET /api/tenant/members` e `/api/items`.

**Passo extra (SU).** Rotas marcadas com SU pedem login recente (10 minutos). Sem ele, respondem `403 reauthentication_required`; a tela chama `POST /api/auth/reauthenticate` e repete.

## Entrar

O andamento de um login, cadastro ou troca de senha fica em um cookie `HttpOnly` próprio. A tela só envia o que a pessoa digitou.

| Rota                                                                                 | Corpo                | Resposta                                                                            |
| ------------------------------------------------------------------------------------ | -------------------- | ----------------------------------------------------------------------------------- |
| `GET /api/auth/options`                                                              |                      | `AuthOptions`                                                                       |
| `POST /api/auth/sign-up`                                                             | `SignUpBody`         | `AuthStep` (`confirm_email`), igual se o e-mail já tem conta                        |
| `POST /api/auth/sign-up/confirm`                                                     | `ConfirmCodeBody`    | `AuthStep` (`signed_in`)                                                            |
| `POST /api/auth/sign-in`                                                             | `SignInBody`         | `AuthStep` (`signed_in` ou `mfa`)                                                   |
| `POST /api/auth/mfa`                                                                 | `MfaBody`            | `AuthStep` (`signed_in`)                                                            |
| `POST /api/auth/resend`                                                              |                      | `AuthStep`, o mesmo passo com o novo `resendAfter`                                  |
| `POST /api/auth/password/forgot`                                                     | `ForgotPasswordBody` | `AuthStep` (`reset_code`)                                                           |
| `POST /api/auth/password/reset`                                                      | `ResetPasswordBody`  | `AuthStep` (`sign_in`); encerra sessões e aplicativos e desvincula contas externas  |
| `GET /api/auth/provider/:id/start?returnTo=/x&purpose=sign_in\|link\|reauthenticate` |                      | redireciona ao provedor                                                             |
| `GET /api/auth/provider/:id/callback`                                                |                      | redireciona à web; com MFA, a `/login?step=mfa`; em erro, a `/login?error=<código>` |
| `POST /api/auth/reauthenticate`                                                      | `ReauthenticateBody` | 204                                                                                 |
| `POST /api/auth/sign-out`                                                            |                      | 204                                                                                 |

Códigos de `/login?error=`: `provider_failed`, `provider_email_unverified`, `account_exists` (já existe conta com o e-mail: entre com a senha e vincule em Configurações).

Com `purpose=link` ou `reauthenticate`, o erro volta em `returnTo?error=<código>`. `link` pede login recente, como as rotas SU.

## Minha conta

| Rota                                  | Corpo                | Resposta                                                    |
| ------------------------------------- | -------------------- | ----------------------------------------------------------- |
| `GET /api/me`                         |                      | `MeResponse`, ou 401                                        |
| `PATCH /api/me`                       | `UpdateProfileBody`  | `MeResponse`                                                |
| `GET /api/me/security`                |                      | `SecurityView`                                              |
| `POST /api/me/password` SU            | `ChangePasswordBody` | 204; encerra as outras sessões e os aplicativos             |
| `POST /api/me/mfa/totp` SU            |                      | `TotpEnrollment`                                            |
| `POST /api/me/mfa/totp/confirm` SU    | `MfaBody`            | `RecoveryCodes`; encerra as outras sessões                  |
| `DELETE /api/me/mfa/totp` SU          |                      | 204; encerra as outras sessões                              |
| `POST /api/me/mfa/recovery-codes` SU  |                      | `RecoveryCodes`                                             |
| `DELETE /api/me/identities/:id` SU    |                      | 204                                                         |
| `GET /api/me/sessions`                |                      | `SessionView[]`                                             |
| `DELETE /api/me/sessions/:id`         |                      | 204                                                         |
| `POST /api/me/sessions/revoke-others` |                      | 204                                                         |
| `GET /api/me/events`                  |                      | `SecurityEventView[]`: 50 mais novos e as 10 últimas falhas |
| `GET /api/me/apps`                    |                      | `ConnectedApp[]`                                            |
| `DELETE /api/me/apps/:id`             |                      | 204                                                         |

## Organizações (tenants)

| Rota                                      | Corpo                  | Resposta                        |
| ----------------------------------------- | ---------------------- | ------------------------------- |
| `POST /api/tenants`                       | `CreateTenantBody`     | `MeResponse`, já na nova        |
| `POST /api/tenants/:id/activate`          |                        | `MeResponse`                    |
| `PATCH /api/tenant` SU                    | `UpdateTenantBody`     | `MeResponse`                    |
| `GET /api/tenant/members`                 |                        | `MemberView[]`                  |
| `PATCH /api/tenant/members/:id` SU        | `{ role }`             | `MemberView[]`                  |
| `DELETE /api/tenant/members/:id` SU       |                        | 204                             |
| `GET /api/tenant/invitations`             |                        | `InvitationView[]`              |
| `POST /api/tenant/invitations` SU         | `CreateInvitationBody` | `InvitationView`                |
| `DELETE /api/tenant/invitations/:id`      |                        | 204                             |
| `POST /api/invitations/preview` (pública) | `{ token }`            | `InvitationPreview`             |
| `POST /api/invitations/accept`            | `{ token }`            | `MeResponse`, já na organização |

O link do convite é `WEB_URL/invite#<token>`: o que vem depois de `#` não chega a servidores nem a logs.

## Aplicativos (OAuth 2.0)

| Rota                               | Corpo           | Resposta                                         |
| ---------------------------------- | --------------- | ------------------------------------------------ |
| `GET /api/tenant/apps`             |                 | `AppView[]`                                      |
| `POST /api/tenant/apps` SU         | `CreateAppBody` | `CreatedApp`                                     |
| `DELETE /api/tenant/apps/:id` SU   |                 | 204                                              |
| `GET /api/oauth/consent/:request`  |                 | `ConsentView`                                    |
| `POST /api/oauth/consent/:request` | `{ decision }`  | `ConsentResult`; a tela navega para `redirectTo` |

As rotas do protocolo (`/api/oauth/par`, `authorize`, `token`, `revoke`, `introspect`) estão em [`seguranca.md`](seguranca.md). O `authorize` leva à tela `/oauth/consent?request=<id>`, ou a `/login?returnTo=...` sem sessão. Permitir (`decision: allow`) pede login recente, como as rotas SU; recusar, não.

## Módulo de exemplo

`GET` e `POST /api/items`, `PATCH` e `DELETE /api/items/:id` (`ItemView`).

## Saúde

`GET /api/health` (pública): `{ "status": "ok" }` quando os dois acessos ao banco respondem; senão, 503.
