import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { Mention } from './mention-rows';
import { select } from './note-dom';
import { FormattedText, loadTextEditor, TextEditor } from './text-editor';
import { type } from './typing.testing';

const all: Mention[] = [
  { id: 'p1', name: 'Pessoa Exemplo', detail: 'Aurora', href: '/pessoas/p1', group: 'Pessoas' },
  { id: 'o1', name: 'Aurora', href: '/organizacoes/o1', group: 'Organizações' },
];

let content = '';
const find = vi.fn(() => Promise.resolve(all));
function Field() {
  const [value, setValue] = useState('');
  return (
    <TextEditor
      mentions={find}
      aria-label="Anotações"
      value={value}
      onChange={(next) => {
        content = next;
        setValue(next);
      }}
    />
  );
}
function open() {
  render(<Field />);
  const note = screen.getByRole('textbox', { name: 'Anotações' });
  act(() => {
    note.focus();
    select(note, { line: 0, at: 0 });
  });
  return note;
}
const options = () => screen.queryAllByRole('option').map((option) => option.textContent.slice(1));

beforeAll(async () => {
  await loadTextEditor();
});
beforeEach(() => {
  find.mockImplementation(() => Promise.resolve(all));
  // jsdom does not measure a selection.
  Range.prototype.getBoundingClientRect = () => new DOMRect();
});

it('"@" offers what was found, and the chosen one becomes a link to its page', async () => {
  const note = open();
  type(note, 'Falei com @aur');
  await waitFor(() => expect(options()).toEqual(['Pessoa ExemploAurora', 'Aurora']));
  await waitFor(() => expect(find).toHaveBeenLastCalledWith('aur'));
  fireEvent.keyDown(note, { key: 'ArrowDown' });
  fireEvent.keyDown(note, { key: 'Enter' });
  expect(content.trim()).toBe('Falei com [Aurora](/organizacoes/o1)');
  expect(options()).toEqual([]);
});

it('an address and an "@" put away with Esc offer nothing', async () => {
  const note = open();
  type(note, 'pessoa@aur');
  expect(options()).toEqual([]);
  type(note, ' @a');
  await waitFor(() => expect(options()).toHaveLength(2));
  fireEvent.keyDown(document, { key: 'Escape' });
  await waitFor(() => expect(options()).toEqual([]));
  type(note, 'n');
  expect(options()).toEqual([]);
});

it('a link of the app opens here, and the one of another site in a new tab', () => {
  render(<FormattedText text="[Aurora](/organizacoes/o1) e [site](https://example.com)" />);
  const [inside, outside] = screen.getAllByRole('link');
  expect(inside).toHaveAttribute('href', '/organizacoes/o1');
  expect(inside).not.toHaveAttribute('target');
  expect(outside).toHaveAttribute('target', '_blank');
});
