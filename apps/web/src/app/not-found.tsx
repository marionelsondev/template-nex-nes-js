import { SearchX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { StandaloneMessage } from '@/components/standalone-message';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Página não encontrada' };

export default function NotFound() {
  return (
    <StandaloneMessage
      icon={<SearchX aria-hidden="true" className="size-5" />}
      title="Página não encontrada"
      actions={
        <Button asChild>
          <Link href="/">Voltar ao início</Link>
        </Button>
      }
    >
      <p>O endereço que você abriu não existe ou foi movido.</p>
    </StandaloneMessage>
  );
}
