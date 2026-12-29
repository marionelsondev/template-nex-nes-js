import type { UseQueryResult } from '@tanstack/react-query';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Notice } from '@/components/base/notice';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { errorText, isApiRequestError } from '@/lib/api-client';

/** The content of a query, or that it is still loading, or why it did not come. */
export function Loaded<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isPending) {
    return (
      <div role="status" className="p-5">
        <p className="sr-only">Carregando...</p>
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  if (isApiRequestError(query.error) && query.error.code === 'mfa_required') {
    return (
      <div className="space-y-3 p-5 text-sm">
        <p>{query.error.message}</p>
        <Button asChild>
          <Link href="/settings/security">Ativar em Segurança</Link>
        </Button>
      </div>
    );
  }
  return (
    <Notice
      tone="error"
      title="Não foi possível carregar"
      actionLabel="Tentar de novo"
      onAction={() => void query.refetch()}
    >
      {query.error ? errorText(query.error) : null}
    </Notice>
  );
}
