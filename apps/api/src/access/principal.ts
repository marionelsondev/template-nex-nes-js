import type { OAuthScope, Role } from '@app/shared';
import type { Request } from 'express';

export interface CurrentSession {
  id: string;
  /** Changes with everything that `SessionsService.renew` does. */
  tokenHash: string;
  userId: string;
  activeTenantId: string | null;
  methods: string[];
  authenticatedAt: Date;
}

/** Who makes the request. Filled only by `AccessGuard`. */
export interface Principal {
  userId: string;
  /** A person in the browser. Null when an application acts for them. */
  session: CurrentSession | null;
  app: { clientId: string; grantId: string; scopes: OAuthScope[] } | null;
  tenant: { id: string; role: Role } | null;
}

export type AuthenticatedRequest = Request & { principal?: Principal };

/** Recorded in the session when a second factor was used. */
export const SECOND_FACTORS: ReadonlySet<string> = new Set(['otp', 'recovery']);
export const hasSecondFactor = (methods: readonly string[]): boolean =>
  methods.some((method) => SECOND_FACTORS.has(method));
