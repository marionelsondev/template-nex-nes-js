'use client';

import { useQuery } from '@tanstack/react-query';
import { History, MonitorSmartphone } from 'lucide-react';
import { useState } from 'react';
import { formatDateTime } from '@/components/fields';
import { Loaded } from '@/components/settings/loaded';
import { SettingsGroup } from '@/components/settings/settings-group';
import { SettingsRow } from '@/components/settings/settings-row';
import { useAccountAction } from '@/components/settings/use-account-action';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { eventsQuery, revokeOtherSessions, revokeSession, sessionsQuery } from '@/lib/account-api';

/** Where the account is open. */
export function SessionsGroup() {
  const sessions = useQuery(sessionsQuery);
  const end = useAccountAction(revokeSession, 'Sessão encerrada.');
  const endOthers = useAccountAction(revokeOtherSessions, 'As outras sessões foram encerradas.');
  const busy = end.isPending || endOthers.isPending;
  return (
    <SettingsGroup
      title="Sessões"
      icon={MonitorSmartphone}
      padded={false}
      actions={
        sessions.data?.some(({ current }) => !current) ? (
          <Button variant="outline" size="sm" disabled={busy} onClick={() => endOthers.mutate()}>
            Encerrar as outras
          </Button>
        ) : null
      }
    >
      <Loaded query={sessions}>
        {(list) => (
          <ul className="divide-line divide-y">
            {list.map(({ id, current, device, ip, lastSeenAt }) => (
              <li key={id}>
                <SettingsRow
                  title={
                    <>
                      {device}
                      {current ? <Badge variant="outline">Esta sessão</Badge> : null}
                    </>
                  }
                  details={[
                    [ip, `último uso em ${formatDateTime(lastSeenAt)}`].filter(Boolean).join(' · '),
                  ]}
                >
                  {current ? null : (
                    <Button
                      variant="outline"
                      disabled={busy}
                      aria-label={`Encerrar ${device}`}
                      onClick={() => end.mutate(id)}
                    >
                      Encerrar
                    </Button>
                  )}
                </SettingsRow>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </SettingsGroup>
  );
}

const FIRST_EVENTS = 5;

/** What happened to the account, the newest first. */
export function ActivityGroup() {
  const events = useQuery(eventsQuery);
  const [all, setAll] = useState(false);
  return (
    <SettingsGroup title="Atividade recente" icon={History} padded={false}>
      <Loaded query={events}>
        {(list) =>
          list.length ? (
            <>
              <ul className="divide-line divide-y">
                {(all ? list : list.slice(0, FIRST_EVENTS)).map((event) => (
                  <li key={event.id}>
                    <SettingsRow
                      title={event.label}
                      details={[[event.device, event.ip].filter(Boolean).join(' · ')]}
                    >
                      <span className="text-muted-foreground text-xs tabular-nums">
                        {formatDateTime(event.createdAt)}
                      </span>
                    </SettingsRow>
                  </li>
                ))}
              </ul>
              {all || list.length <= FIRST_EVENTS ? null : (
                <div className="border-line border-t p-2 text-center">
                  <Button variant="ghost" onClick={() => setAll(true)}>
                    Mostrar mais
                  </Button>
                </div>
              )}
            </>
          ) : (
            <p className="text-muted-foreground p-5 text-sm">Nada por enquanto.</p>
          )
        }
      </Loaded>
    </SettingsGroup>
  );
}
