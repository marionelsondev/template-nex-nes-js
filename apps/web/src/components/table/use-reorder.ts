'use client';

import { useState, type DragEvent } from 'react';

/** Moves the items of a row or of a column with the mouse; they change places on the way. */
export function useReorder(ids: readonly string[], onMove: (id: string, to: number) => void) {
  const [drag, setDrag] = useState<{ id: string; to: number } | null>(null);
  const order = drag ? ids.filter((id) => id !== drag.id).toSpliced(drag.to, 0, drag.id) : ids;
  const itemProps = (id: string) => ({
    draggable: true,
    'data-dragging': drag?.id === id || undefined,
    onDragStart: (event: DragEvent) => {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', id);
      setDrag({ id, to: ids.indexOf(id) });
    },
    onDragOver: (event: DragEvent) => {
      if (!drag) return;
      event.preventDefault();
      const to = order.indexOf(id);
      if (id !== drag.id && to !== drag.to) setDrag({ ...drag, to });
    },
    onDrop: (event: DragEvent) => {
      if (!drag) return;
      event.preventDefault();
      if (drag.to !== ids.indexOf(drag.id)) onMove(drag.id, drag.to);
      setDrag(null);
    },
    onDragEnd: () => setDrag(null),
  });
  return { order, itemProps };
}
