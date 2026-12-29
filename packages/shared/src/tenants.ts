import { z } from 'zod';
import { ITEM_STATUSES, OAUTH_SCOPES, ROLES, type OAuthScope, type Role } from './vocabulary.js';

const tenantName = z
  .string({ error: 'Informe o nome.' })
  .trim()
  .min(2, 'Use pelo menos 2 caracteres.')
  .max(80, 'Use no máximo 80 caracteres.')
  .refine((value) => !/[\p{Cc}<>]|:\/\//u.test(value), 'O nome tem caracteres não permitidos.');

export const createTenantBodySchema = z.strictObject({ name: tenantName });
export const updateTenantBodySchema = z
  .strictObject({ name: tenantName, requireMfa: z.boolean() })
  .partial();
export const changeRoleBodySchema = z.strictObject({ role: z.enum(ROLES) });
export const createInvitationBodySchema = z.strictObject({
  email: z
    .string({ error: 'Informe o e-mail.' })
    .trim()
    .toLowerCase()
    .max(254, 'E-mail longo demais.')
    .pipe(z.email('Informe um e-mail válido.')),
  role: z.enum(ROLES),
});
export const invitationTokenBodySchema = z.strictObject({ token: z.string().min(20).max(128) });

/** What the role of the person allows, calculated by the API: the screens never decide it. */
export interface Permissions {
  canManageTenant: boolean;
  canManageMembers: boolean;
  canManageApps: boolean;
  /** Roles this person may give in an invitation or in a change of role. */
  assignableRoles: Role[];
}

/** `GET /api/me`. */
export interface MeResponse {
  user: { id: string; name: string; email: string };
  /** The one in use in this session. Null: none yet (create one, or accept an invitation). */
  tenant: { id: string; name: string; requireMfa: boolean; role: Role } | null;
  tenants: { id: string; name: string; role: Role }[];
  /** Null without a tenant in use. */
  permissions: Permissions | null;
}

export interface MemberView {
  /** Id of the membership. */
  id: string;
  user: { id: string; name: string; email: string };
  role: Role;
  joinedAt: string;
  you: boolean;
  canChangeRole: boolean;
  canRemove: boolean;
}

export interface InvitationView {
  id: string;
  email: string;
  role: Role;
  expiresAt: string;
  createdAt: string;
}

export interface InvitationPreview {
  tenantName: string;
  role: Role;
  email: string;
  invitedBy: string | null;
}

// --- Applications (OAuth 2.0 clients) of the tenant ----------------------------------------------

const noRedirectUri = 'Informe o endereço de retorno.';

export const createAppBodySchema = z.strictObject({
  name: tenantName,
  /** Public: runs where a secret cannot be kept (telephone, computer). The API answers no other site (CORS). */
  kind: z.enum(['public', 'confidential']),
  redirectUris: z
    .array(z.string().trim().min(1, noRedirectUri).max(500, 'Use no máximo 500 caracteres.'))
    .min(1, noRedirectUri)
    .max(10, 'Informe no máximo 10 endereços.'),
  scopes: z.array(z.enum(OAUTH_SCOPES)).min(1, 'Escolha pelo menos uma permissão.'),
});
export type CreateAppBody = z.infer<typeof createAppBodySchema>;

export interface AppView {
  /** The `client_id`. */
  id: string;
  name: string;
  kind: 'public' | 'confidential';
  redirectUris: string[];
  scopes: OAuthScope[];
  createdAt: string;
}
/** `clientSecret` comes only once, when a confidential application is created. */
export interface CreatedApp extends AppView {
  clientSecret: string | null;
}

/** An application this person authorized (`GET /api/me/apps`). */
export interface ConnectedApp {
  /** Id of the authorization. */
  id: string;
  name: string;
  tenantName: string;
  scopes: OAuthScope[];
  createdAt: string;
  lastUsedAt: string | null;
}

/** `GET /api/oauth/consent/:request`: what the consent screen shows. */
export interface ConsentView {
  app: { name: string; redirectHost: string };
  tenantName: string;
  user: { name: string; email: string };
  scopes: { scope: OAuthScope; label: string }[];
}
export const consentBodySchema = z.strictObject({ decision: z.enum(['allow', 'deny']) });
export interface ConsentResult {
  redirectTo: string;
}

// --- Example of a business module -----------------------------------------------------------------

const itemTitle = z
  .string({ error: 'Informe o título.' })
  .trim()
  .min(1, 'Informe o título.')
  .max(200, 'Use no máximo 200 caracteres.');
export const createItemBodySchema = z.strictObject({
  title: itemTitle,
  status: z.enum(ITEM_STATUSES).default('todo'),
});
export const updateItemBodySchema = z
  .strictObject({ title: itemTitle, status: z.enum(ITEM_STATUSES) })
  .partial();

export interface ItemView {
  id: string;
  title: string;
  status: (typeof ITEM_STATUSES)[number];
  createdAt: string;
  updatedAt: string;
}

export type CreateTenantBody = z.infer<typeof createTenantBodySchema>;
export type UpdateTenantBody = z.infer<typeof updateTenantBodySchema>;
export type CreateInvitationBody = z.infer<typeof createInvitationBodySchema>;
export type ConsentBody = z.infer<typeof consentBodySchema>;
export type CreateItemBody = z.infer<typeof createItemBodySchema>;
export type UpdateItemBody = z.infer<typeof updateItemBodySchema>;
