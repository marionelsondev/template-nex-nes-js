import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { TextEditor } from './text-editor';

function Field() {
  const [value, setValue] = useState('');
  return <TextEditor autoFocus aria-label="Texto" value={value} onChange={setValue} />;
}

// Its own file: here the editor was not loaded yet.
it('takes the first letters before the editor arrives, and goes on in it', async () => {
  const shortcut = vi.fn();
  window.addEventListener('keydown', (event) => {
    if (!event.defaultPrevented) shortcut();
  });
  render(<Field />);
  await userEvent.keyboard('Certo');
  const field = () => screen.getByRole('textbox', { name: 'Texto' });
  await waitFor(() => expect(field()).toHaveAttribute('contenteditable'));
  expect(field()).toHaveTextContent('Certo');
  expect(field()).toHaveFocus();
  expect(shortcut).not.toHaveBeenCalled();
});
