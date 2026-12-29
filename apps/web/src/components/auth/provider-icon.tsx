import { KeyRound } from 'lucide-react';

/** The mark of the provider: a file, because its colors are of the brand and not of the tokens. */
export function ProviderIcon({ id }: { id: string }) {
  if (id !== 'google') return <KeyRound aria-hidden="true" className="size-4 shrink-0" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/brand/google-g.svg" alt="" width={16} height={16} />;
}
