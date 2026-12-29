import {
  createParamDecorator,
  type ExecutionContext,
  InternalServerErrorException,
  SetMetadata,
} from '@nestjs/common';
import type { OAuthScope } from '@app/shared';
import type { Action, Resource } from './policy.js';
import type { AuthenticatedRequest, CurrentSession, Principal } from './principal.js';

/**
 * Every route says who may call it, with exactly one of `@Public`, `@SessionOnly` or `@Requires`.
 * A route that says nothing is refused, and a test fails (test/e2e/routes.e2e-spec.ts).
 */
export const ACCESS = Symbol('access');
export type Access =
  { kind: 'public' } | { kind: 'session' } | { kind: 'tenant'; action: Action; resource: Resource };

/** Two on the same place would leave only the upper one, in silence: the API does not even start. */
const access =
  (value: Access) =>
  (target: object, key?: string | symbol, descriptor?: PropertyDescriptor): void => {
    const place = (descriptor?.value ?? target) as object;
    if (Reflect.hasOwnMetadata(ACCESS, place))
      throw new Error(`More than one access decorator in ${String(key ?? 'a controller')}`);
    Reflect.defineMetadata(ACCESS, value, place);
  };

/** Anyone, without an account. */
export const Public = () => access({ kind: 'public' });
/** A signed-in person, even without a tenant: account, creating a tenant, accepting an invitation. */
export const SessionOnly = () => access({ kind: 'session' });
/** A member of the tenant in use, whose role allows it (policy.ts). */
export const Requires = (action: Action, resource: Resource) =>
  access({ kind: 'tenant', action, resource });

export const STEP_UP = Symbol('step-up');
/** Also requires having proved who they are in the last 10 minutes. */
export const StepUp = () => SetMetadata(STEP_UP, true);

export const APP_SCOPE = Symbol('app-scope');
/** Also open to OAuth applications with this scope. Without it, only the browser session enters. */
export const AllowApps = (scope: OAuthScope) => SetMetadata(APP_SCOPE, scope);

function principalOf(context: ExecutionContext): Principal {
  const { principal } = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (!principal) throw new InternalServerErrorException('Route without a principal');
  return principal;
}

export const CurrentPrincipal = createParamDecorator((_: unknown, context: ExecutionContext) =>
  principalOf(context),
);

/** The browser session. Only for routes without `@AllowApps`. */
export const Session = createParamDecorator(
  (_: unknown, context: ExecutionContext): CurrentSession => {
    const { session } = principalOf(context);
    if (!session) throw new InternalServerErrorException('Route without a session');
    return session;
  },
);
