import { fireEvent } from '@testing-library/react';

/** jsdom does not write: what the browser asks before, and what it tells after. */
export const before = (note: HTMLElement, inputType: string, data: string | null = null) =>
  fireEvent(
    note,
    new InputEvent('beforeinput', { inputType, data, bubbles: true, cancelable: true }),
  );
export function type(note: HTMLElement, text: string) {
  for (const data of text) {
    if (!before(note, 'insertText', data)) continue;
    const range = getSelection()!.getRangeAt(0);
    const { startContainer: node, startOffset } = range;
    if (node instanceof Text) {
      node.insertData(startOffset, data);
      getSelection()!.collapse(node, startOffset + 1);
    } else {
      const added = document.createTextNode(data);
      const next = node.childNodes[startOffset];
      if (next?.nodeName === 'BR' && next === node.lastChild) next.replaceWith(added);
      else node.insertBefore(added, next ?? null);
      getSelection()!.collapse(added, 1);
    }
    fireEvent(note, new InputEvent('input', { inputType: 'insertText', data, bubbles: true }));
  }
}
