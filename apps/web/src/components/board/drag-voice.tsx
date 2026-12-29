import { useState } from 'react';

/** Says out loud where something is while the keyboard moves it. Empty: nothing is moving. */
export function DragVoice({ text }: { text: string }) {
  const [last, setLast] = useState('');
  if (text && last !== text) setLast(text);
  return (
    <p aria-live="assertive" className="sr-only">
      {text || (last && `Fim do movimento. ${last}`)}
    </p>
  );
}
