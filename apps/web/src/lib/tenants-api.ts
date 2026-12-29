import type {
  CreateInvitationBody,
  CreateTenantBody,
  InvitationPreview,
  InvitationView,
  MemberView,
  MeResponse,
  Role,
  UpdateTenantBody,
} from '@app/shared/web';
import { apiRequest } from './api-client';

export const createTenant = (body: CreateTenantBody) =>
  apiRequest<MeResponse>('/api/tenants', { method: 'POST', body });
export const activateTenant = (id: string) =>
  apiRequest<MeResponse>(`/api/tenants/${id}/activate`, { method: 'POST' });
export const updateTenant = (body: UpdateTenantBody) =>
  apiRequest<MeResponse>('/api/tenant', { method: 'PATCH', body });

export const membersQuery = {
  queryKey: ['tenant', 'members'],
  queryFn: () => apiRequest<MemberView[]>('/api/tenant/members'),
};
export const changeRole = ({ id, role }: { id: string; role: Role }) =>
  apiRequest<MemberView[]>(`/api/tenant/members/${id}`, { method: 'PATCH', body: { role } });
export const removeMember = (id: string) =>
  apiRequest(`/api/tenant/members/${id}`, { method: 'DELETE' });

export const invitationsQuery = {
  queryKey: ['tenant', 'invitations'],
  queryFn: () => apiRequest<InvitationView[]>('/api/tenant/invitations'),
};
export const createInvitation = (body: CreateInvitationBody) =>
  apiRequest<InvitationView>('/api/tenant/invitations', { method: 'POST', body });
export const revokeInvitation = (id: string) =>
  apiRequest(`/api/tenant/invitations/${id}`, { method: 'DELETE' });

export const previewInvitation = (token: string) =>
  apiRequest<InvitationPreview>('/api/invitations/preview', { method: 'POST', body: { token } });
export const acceptInvitation = (token: string) =>
  apiRequest<MeResponse>('/api/invitations/accept', { method: 'POST', body: { token } });
