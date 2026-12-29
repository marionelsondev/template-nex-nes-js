import { ROLES } from '@app/shared';
import {
  type Action,
  can,
  canManageMember,
  permissionsOf,
  type Resource,
  rolesAssignableBy,
} from './policy.js';

const ACTIONS: Action[] = ['read', 'create', 'update', 'delete'];
const allowed = (role: (typeof ROLES)[number], resource: Resource) =>
  ACTIONS.filter((action) => can(role, action, resource));

describe('access policy', () => {
  it('lets a member work, and only see the organization and its people', () => {
    expect(allowed('member', 'items')).toEqual(ACTIONS);
    expect(allowed('member', 'tenant')).toEqual(['read']);
    expect(allowed('member', 'members')).toEqual(['read']);
    expect(allowed('member', 'invitations')).toEqual([]);
    expect(allowed('member', 'apps')).toEqual([]);
  });

  it('leaves deleting the organization to the owner', () => {
    expect(can('owner', 'delete', 'tenant')).toBe(true);
    expect(allowed('admin', 'tenant')).toEqual(['read', 'update']);
  });

  it('lets nobody give a role above their own, nor touch who has it', () => {
    expect(rolesAssignableBy('owner')).toEqual(['owner', 'admin', 'member']);
    expect(rolesAssignableBy('admin')).toEqual(['admin', 'member']);
    expect(rolesAssignableBy('member')).toEqual([]);
    expect(canManageMember('admin', 'owner')).toBe(false);
    expect(canManageMember('admin', 'admin')).toBe(true);
    for (const role of ROLES) expect(canManageMember('member', role)).toBe(false);
  });

  it('tells the screens the same that it applies', () => {
    expect(permissionsOf('member')).toEqual({
      canManageTenant: false,
      canManageMembers: false,
      canManageApps: false,
      assignableRoles: [],
    });
    expect(permissionsOf('admin')).toMatchObject({
      canManageTenant: true,
      canManageMembers: true,
      canManageApps: true,
    });
  });
});
