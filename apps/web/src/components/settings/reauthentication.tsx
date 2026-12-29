'use client';

import type { ReauthenticateBody, SecurityView } from '@app/shared/web';
import {
  useMutation,
  useQuery,
  type UseMutationOptions,
  type UseMutationResult,
} from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AuthField, authFieldErrors, formText, PasswordField } from '@/components/auth/auth-fields';
import { ProviderIcon } from '@/components/auth/provider-icon';
import { useToast } from '@/components/layout/toast-provider';
import { Loaded } from '@/components/settings/loaded';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { securityQuery } from '@/lib/account-api';
import { errorText, isApiRequestError } from '@/lib/api-client';
import { authOptionsKey, fetchAuthOptions, providerHref, reauthenticate } from '@/lib/auth-client';
import { providerErrorText } from '@/lib/labels';

type Confirmed = <T>(call: () => Promise<T>) => Promise<T>;

const ConfirmedContext = createContext<Confirmed>((call) => call());

/**
 * Makes a call and, when the API answers that it wants to know again who is there, asks the person
 * and repeats it. Given up on, the call fails with that same answer.
 */
const useConfirmed = () => useContext(ConfirmedContext);

/** A mutation that may need the person to confirm who they are. */
export function useConfirmedMutation<T, V = void>({
  mutationFn,
  ...options
}: Omit<UseMutationOptions<T, Error, V>, 'mutationFn'> & {
  mutationFn: (variables: V) => Promise<T>;
}): UseMutationResult<T, Error, V> {
  const confirmed = useConfirmed();
  return useMutation({
    ...options,
    mutationFn: (variables) => confirmed(() => mutationFn(variables)),
  });
}

/** One dialog for all the calls within it. `email`: whose password it asks for. */
export function ReauthenticationProvider({
  email,
  children,
}: {
  email: string;
  children: ReactNode;
}) {
  const toast = useToast();
  /** Two calls refused together share the same question. */
  const asked = useRef<Promise<boolean> | null>(null);
  const [answer, setAnswer] = useState<{ give: (confirmed: boolean) => void } | null>(null);

  const confirmed = useCallback<Confirmed>(async (call) => {
    try {
      return await call();
    } catch (error) {
      if (!isApiRequestError(error) || error.code !== 'reauthentication_required') throw error;
      asked.current ??= new Promise<boolean>((resolve) => {
        setAnswer({
          give: (value) => {
            asked.current = null;
            setAnswer(null);
            resolve(value);
          },
        });
      });
      if (!(await asked.current)) throw error;
      return call();
    }
  }, []);

  // Back from a provider that did not confirm or link: the API says why in the address.
  useEffect(() => {
    const url = new URL(window.location.href);
    const code = url.searchParams.get('error');
    if (!code) return;
    url.searchParams.delete('error');
    window.history.replaceState(null, '', url.pathname + url.search);
    toast({ message: providerErrorText(code, { linking: true }), problem: true });
  }, [toast]);

  return (
    <ConfirmedContext value={confirmed}>
      {children}
      {answer ? <ReauthenticationDialog email={email} onAnswer={answer.give} /> : null}
    </ConfirmedContext>
  );
}

function ReauthenticationDialog({
  email,
  onAnswer,
}: {
  email: string;
  onAnswer: (confirmed: boolean) => void;
}) {
  const security = useQuery(securityQuery);
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onAnswer(false))}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirme que é você</DialogTitle>
          <DialogDescription className="not-sr-only text-muted-foreground mt-1 text-sm">
            Esta ação pede uma confirmação recente de identidade.
          </DialogDescription>
        </DialogHeader>
        <Loaded query={security}>
          {(view) =>
            view.hasPassword || view.mfa.enabled ? (
              <ProofForm
                email={email}
                password={view.hasPassword}
                onConfirmed={() => onAnswer(true)}
              />
            ) : (
              <ProviderProof identities={view.identities} />
            )
          }
        </Loaded>
      </DialogContent>
    </Dialog>
  );
}

/** The password or, for who has none, the code of the authenticator or a recovery one. */
function ProofForm({
  email,
  password,
  onConfirmed,
}: {
  email: string;
  password: boolean;
  onConfirmed: () => void;
}) {
  const confirm = useMutation({
    mutationFn: (body: ReauthenticateBody) => reauthenticate(body),
    onSuccess: onConfirmed,
    gcTime: 0,
  });
  const errors = authFieldErrors(confirm.error);
  const inField = Boolean(errors.password ?? errors.code);
  const form = useRef<HTMLFormElement>(null);
  // The window opened before knowing which field to draw.
  useEffect(() => form.current?.querySelector<HTMLElement>('input:not([hidden])')?.focus(), []);
  return (
    <form
      ref={form}
      method="post"
      noValidate
      className="flex min-h-0 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        if (confirm.isPending) return;
        const data = new FormData(event.currentTarget);
        confirm.mutate(
          password
            ? { password: formText(data, 'password') }
            : { code: formText(data, 'code').trim() },
        );
      }}
    >
      <div className="phone:px-5 space-y-4 overflow-y-auto px-6 py-3">
        {confirm.error && !inField ? (
          <Alert variant="destructive">{errorText(confirm.error)}</Alert>
        ) : null}
        {password ? (
          <>
            {/* Tells the password manager whose password this is. */}
            <input type="email" autoComplete="username" value={email} readOnly hidden />
            <PasswordField
              id="reauthentication-password"
              autoComplete="current-password"
              required
              error={errors.password}
            />
          </>
        ) : (
          <AuthField
            id="reauthentication-code"
            label="Código do autenticador ou de recuperação"
            name="code"
            type="text"
            autoCapitalize="none"
            spellCheck={false}
            autoComplete="one-time-code"
            required
            error={errors.code}
          />
        )}
      </div>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">Cancelar</Button>
        </DialogClose>
        <Button type="submit" disabled={confirm.isPending} aria-busy={confirm.isPending}>
          Confirmar
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Without a password or an authenticator, the provider confirms, in another document. */
function ProviderProof({ identities }: { identities: SecurityView['identities'] }) {
  // Not `usePathname`, which loses the query, such as the request of the consent screen.
  const here = window.location.pathname + window.location.search;
  const options = useQuery({ queryKey: authOptionsKey, queryFn: fetchAuthOptions });
  return (
    <Loaded query={options}>
      {({ providers }) => (
        <div className="phone:px-5 space-y-3 px-6 pt-3 pb-6">
          {providers
            .filter(({ id }) => identities.some(({ provider }) => provider === id))
            .map(({ id, name }) => (
              <Button key={id} variant="outline" size="lg" className="w-full gap-2.5" asChild>
                <a href={providerHref(id, 'reauthenticate', here)}>
                  <ProviderIcon id={id} />
                  Confirmar com {name}
                </a>
              </Button>
            ))}
          <p className="text-muted-foreground text-xs">
            Você volta para esta tela depois. Então, repita a ação.
          </p>
        </div>
      )}
    </Loaded>
  );
}
