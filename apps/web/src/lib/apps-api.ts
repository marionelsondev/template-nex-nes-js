import type { AppView, CreateAppBody, CreatedApp } from '@app/shared/web';
import { apiRequest } from './api-client';

export const appsQuery = {
  queryKey: ['tenant', 'apps'],
  queryFn: () => apiRequest<AppView[]>('/api/tenant/apps'),
};
export const createApp = (body: CreateAppBody) =>
  apiRequest<CreatedApp>('/api/tenant/apps', { method: 'POST', body });
export const removeApp = (id: string) => apiRequest(`/api/tenant/apps/${id}`, { method: 'DELETE' });
