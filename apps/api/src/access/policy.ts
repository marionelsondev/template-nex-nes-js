import { ASSIGNABLE_ROLES, type Permissions, type Role } from '@app/shared';

export type Action = 'read' | 'create' | 'update' | 'delete';
export type Resource = 'tenant' | 'members' | 'invitations' | 'apps' | 'items';

const ALL: readonly Action[] = ['read', 'create', 'update', 'delete'];
const READ: readonly Action[] = ['read'];
const NONE: readonly Action[] = [];

/** The whole access policy. What is not here is refused. A new module adds its line. */
const POLICY: Record<Resource, Record<Role, readonly Action[]>> = {
  tenant: { owner: ALL, admin: ['read', 'update'], member: READ },
  members: { owner: ALL, admin: ALL, member: READ },
  invitations: { owner: ALL, admin: ALL, member: NONE },
  apps: { owner: ALL, admin: ALL, member: NONE },
  items: { owner: ALL, admin: ALL, member: ALL },
};

export const can = (role: Role, action: Action, resource: Resource): boolean =>
  POLICY[resource][role].includes(action);

/** Nobody gives more than they have: only an owner makes another owner. */
export function rolesAssignableBy(role: Role): Role[] {
  if (role === 'owner') return [...ASSIGNABLE_ROLES];
  return role === 'admin' ? ['admin', 'member'] : [];
}

/** Changing or removing somebody requires being able to give the role they have. */
export const canManageMember = (role: Role, target: Role): boolean =>
  rolesAssignableBy(role).includes(target);

export const permissionsOf = (role: Role): Permissions => ({
  canManageTenant: can(role, 'update', 'tenant'),
  canManageMembers: can(role, 'update', 'members'),
  canManageApps: can(role, 'create', 'apps'),
  assignableRoles: rolesAssignableBy(role),
});
