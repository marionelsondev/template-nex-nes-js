'use client';

import { useQuery } from '@tanstack/react-query';
import { ConnectedAppsGroup } from '@/components/settings/connected-apps-group';
import { IdentitiesGroup } from '@/components/settings/identities-group';
import { Loaded } from '@/components/settings/loaded';
import { PasswordGroup } from '@/components/settings/password-group';
import { ActivityGroup, SessionsGroup } from '@/components/settings/sessions-group';
import { SettingsPage } from '@/components/settings/settings-page';
import { TwoStepGroup } from '@/components/settings/two-step-group';
import { securityQuery } from '@/lib/account-api';

/** Settings, Segurança: how the person signs in, where they are signed in and what has access. */
export function SecurityScreen() {
  return (
    <SettingsPage title="Segurança">
      <SignInGroups />
      <SessionsGroup />
      <ActivityGroup />
      <ConnectedAppsGroup />
    </SettingsPage>
  );
}

function SignInGroups() {
  const security = useQuery(securityQuery);
  return (
    <Loaded query={security}>
      {(view) => (
        <>
          <PasswordGroup hasPassword={view.hasPassword} />
          <TwoStepGroup mfa={view.mfa} />
          <IdentitiesGroup identities={view.identities} />
        </>
      )}
    </Loaded>
  );
}
