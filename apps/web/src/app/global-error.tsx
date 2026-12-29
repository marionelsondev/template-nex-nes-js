'use client';

import { brand } from '@app/shared/web';
import { TriangleAlert } from 'lucide-react';
import { StandaloneMessage } from '@/components/standalone-message';
import { Button } from '@/components/ui/button';
import { reloadPage } from '@/lib/browser';
import './globals.css';

/** Root layout itself failed: the last safety net. */
export default function GlobalError() {
  return (
    <html lang="pt-BR">
      <body>
        <title>{brand.name}</title>
        <StandaloneMessage
          icon={<TriangleAlert aria-hidden="true" className="size-5" />}
          title="Algo deu errado"
          actions={<Button onClick={reloadPage}>Tentar de novo</Button>}
        >
          <p>Não foi possível abrir o aplicativo. Tente de novo em instantes.</p>
        </StandaloneMessage>
      </body>
    </html>
  );
}
