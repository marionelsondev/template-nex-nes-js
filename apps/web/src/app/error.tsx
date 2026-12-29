'use client';

import { TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { StandaloneMessage } from '@/components/standalone-message';
import { Button } from '@/components/ui/button';
import { reloadPage } from '@/lib/browser';

/**
 * Unexpected error on a screen, or the API did not answer who is asking for it. Only a new page asks
 * again for everything: the code that did not arrive and what the server reads.
 */
export default function ErrorPage() {
  return (
    <StandaloneMessage
      icon={<TriangleAlert aria-hidden="true" className="size-5" />}
      title="Algo deu errado"
      actions={
        <>
          <Button onClick={reloadPage}>Tentar de novo</Button>
          <Button asChild variant="outline">
            <Link href="/">Voltar ao início</Link>
          </Button>
        </>
      }
    >
      <p>Não foi possível mostrar esta tela. Tente de novo em instantes.</p>
    </StandaloneMessage>
  );
}
