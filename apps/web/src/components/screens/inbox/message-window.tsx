'use client';

import { useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { MockDraft } from '@/mock/messages';
import { MailComposer } from './mail-composer';

/**
 * A new message, over the list. Closing it keeps what was written; only "Descartar" throws it
 * away, and asks first.
 */
export function MessageWindow({
  draft,
  onChange,
  onClose,
  onSend,
  onSave,
}: {
  draft: MockDraft;
  /** Null: it was thrown away. */
  onChange: (next: MockDraft | null) => void;
  onClose: () => void;
  onSend: (message: MockDraft) => void;
  onSave: (message: MockDraft) => void;
}) {
  const [discarding, setDiscarding] = useState(false);
  const discard = () => {
    onChange(null);
    onClose();
  };
  const written = !!(draft.text.trim() || draft.subject.trim() || draft.to.length);
  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-2xl" aria-describedby={undefined}>
          <DialogHeader className="pl-4">
            <DialogTitle>Nova mensagem</DialogTitle>
          </DialogHeader>
          <MailComposer
            title="Nova mensagem"
            draft={draft}
            onChange={onChange}
            onSend={onSend}
            onSave={onSave}
            onDiscard={() => (written ? setDiscarding(true) : discard())}
            className="min-h-0 flex-1"
          />
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={discarding}
        title="Descartar esta mensagem?"
        description="O que você escreveu será perdido."
        confirmLabel="Descartar"
        destructive
        onCancel={() => setDiscarding(false)}
        onConfirm={discard}
      />
    </>
  );
}
