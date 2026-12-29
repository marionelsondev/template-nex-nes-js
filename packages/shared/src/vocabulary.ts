/** Closed lists that the screens draw. What each one allows is decided only by the API. */

export const ROLES = ['owner', 'admin', 'member'] as const;
export type Role = (typeof ROLES)[number];

/** Roles that an invitation or a change of role may give. The first owner is who creates the tenant. */
export const ASSIGNABLE_ROLES = ['owner', 'admin', 'member'] as const satisfies readonly Role[];

export const ITEM_STATUSES = ['todo', 'doing', 'done'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

/** What an application may ask for. A new module adds its own pair here. */
export const OAUTH_SCOPES = ['profile:read', 'members:read', 'items:read', 'items:write'] as const;
export type OAuthScope = (typeof OAUTH_SCOPES)[number];

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const EMAIL_CODE_LENGTH = 6;
