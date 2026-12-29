import type {
  ChangePasswordBody,
  ConnectedApp,
  MeResponse,
  RecoveryCodes,
  SecurityEventView,
  SecurityView,
  SessionView,
  TotpEnrollment,
  UpdateProfileBody,
} from '@app/shared/web';
import { mePath } from './access';
import { apiRequest } from './api-client';

/** Everything about the account: what one change does to the others is known only by the API. */
export const accountKey = ['account'] as const;

export const fetchMe = () => apiRequest<MeResponse>(mePath);
export const updateProfile = (body: UpdateProfileBody) =>
  apiRequest<MeResponse>(mePath, { method: 'PATCH', body });

export const securityQuery = {
  queryKey: [...accountKey, 'security'],
  queryFn: () => apiRequest<SecurityView>('/api/me/security'),
};
export const sessionsQuery = {
  queryKey: [...accountKey, 'sessions'],
  queryFn: () => apiRequest<SessionView[]>('/api/me/sessions'),
};
export const eventsQuery = {
  queryKey: [...accountKey, 'events'],
  queryFn: () => apiRequest<SecurityEventView[]>('/api/me/events'),
};
export const connectedAppsQuery = {
  queryKey: [...accountKey, 'apps'],
  queryFn: () => apiRequest<ConnectedApp[]>('/api/me/apps'),
};

export const changePassword = (body: ChangePasswordBody) =>
  apiRequest('/api/me/password', { method: 'POST', body });
export const enrollTotp = () => apiRequest<TotpEnrollment>('/api/me/mfa/totp', { method: 'POST' });
export const confirmTotp = (code: string) =>
  apiRequest<RecoveryCodes>('/api/me/mfa/totp/confirm', { method: 'POST', body: { code } });
export const disableTotp = () => apiRequest('/api/me/mfa/totp', { method: 'DELETE' });
export const newRecoveryCodes = () =>
  apiRequest<RecoveryCodes>('/api/me/mfa/recovery-codes', { method: 'POST' });
export const unlinkIdentity = (id: string) =>
  apiRequest(`/api/me/identities/${id}`, { method: 'DELETE' });
export const revokeSession = (id: string) =>
  apiRequest(`/api/me/sessions/${id}`, { method: 'DELETE' });
export const revokeOtherSessions = () =>
  apiRequest('/api/me/sessions/revoke-others', { method: 'POST' });
export const disconnectApp = (id: string) => apiRequest(`/api/me/apps/${id}`, { method: 'DELETE' });
