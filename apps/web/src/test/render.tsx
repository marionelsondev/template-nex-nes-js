import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MeProvider } from '@/components/access-context';
import type { Me } from '@/lib/access';
import { createQueryClient } from '@/lib/query-client';

export const me: Me = {
  user: { id: 'user-1', name: 'Pessoa Exemplo', email: 'pessoa@example.com' },
  tenant: { id: 'tenant-1', name: 'Organização Exemplo', requireMfa: false, role: 'owner' },
  tenants: [
    { id: 'tenant-1', name: 'Organização Exemplo', role: 'owner' },
    { id: 'tenant-2', name: 'Outra Organização', role: 'member' },
  ],
  permissions: {
    canManageTenant: true,
    canManageMembers: true,
    canManageApps: true,
    assignableRoles: ['owner', 'admin', 'member'],
  },
};

/** With the data client of the app, and with who is using it. */
export function renderInApp(ui: ReactElement, person: Me = me) {
  const queryClient = createQueryClient();
  const result = render(
    <QueryClientProvider client={queryClient}>
      <MeProvider me={person}>{ui}</MeProvider>
    </QueryClientProvider>,
  );
  return { ...result, queryClient };
}
