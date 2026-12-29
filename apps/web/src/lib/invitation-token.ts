const KEY = 'app.invitation';

/**
 * The token of `/invite#<token>`, taken out of the address bar and of the history at once. Coming
 * back from the sign-in there is nothing after `#`: it is in the storage of this tab, and leaves it.
 */
export function takeInvitationToken(): string | null {
  const { hash, pathname, search } = window.location;
  const kept = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  if (hash.length < 2) return kept;
  window.history.replaceState(null, '', pathname + search);
  return hash.slice(1);
}

/** Only for the way to the sign-in and back, which opens other documents. */
export function keepInvitationToken(token: string): void {
  sessionStorage.setItem(KEY, token);
}
