'use client';

import { SearchX } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { EmptyState } from '@/components/base/empty-state';
import { usePageTrail } from '@/components/layout/page-trail';
import { Button } from '@/components/ui/button';
import { appHome } from '@/lib/access';

/** An address that does not exist, with the app around it. */
export function PageNotFound() {
  const router = useRouter();
  const title = 'Página não encontrada';
  const leave = { label: 'Voltar ao início', onClick: () => router.push(appHome) };
  usePageTrail([{ label: title }]);
  return (
    <EmptyState
      role="alert"
      className="h-full justify-center"
      icon={SearchX}
      title={title}
      action={
        <Button variant="outline" onClick={leave.onClick}>
          {leave.label}
        </Button>
      }
    >
      O endereço que você abriu não existe ou foi movido.
    </EmptyState>
  );
}
