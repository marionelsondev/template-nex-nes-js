import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { before, type } from './typing.testing';
import { linesOf, select } from './note-dom';
import { FormattedText, loadTextEditor, TextEditor } from './text-editor';

let content = '';

function Field({ start }: { start: string }) {
  const [value, setValue] = useState(start);
  return (
    <TextEditor
      autoFocus
      aria-label="Texto"
      value={value}
      onChange={(next) => {
        content = next;
        setValue(next);
      }}
    />
  );
}

/** The editor with this text and the caret (or the selection) in it: [line, characters before]. */
function open(start = '', from: [number, number] = [0, 0], to = from) {
  content = start;
  render(<Field start={start} />);
  const note = screen.getByRole('textbox', { name: 'Texto' });
  act(() => {
    note.focus();
    select(note, { line: from[0], at: from[1] }, { line: to[0], at: to[1] });
    fireEvent(document, new Event('selectionchange'));
  });
  return note;
}
const enter = (note: HTMLElement) => before(note, 'insertParagraph');
const names = () => screen.queryAllByRole('option').map((option) => option.textContent);

beforeAll(async () => {
  await loadTextEditor();
});
beforeEach(() => {
  document.execCommand = vi.fn(() => true);
  document.queryCommandState = vi.fn(() => false);
  // jsdom does not measure a selection.
  Range.prototype.getBoundingClientRect = () => new DOMRect();
});

describe('what is typed', () => {
  it('becomes boxes, and Enter goes on with an open one', () => {
    const note = open();
    type(note, '[] um');
    enter(note);
    type(note, 'dois');
    expect(content).toBe('- [ ] um\n- [ ] dois');
    enter(note);
    enter(note);
    type(note, 'fora');
    expect(content).toBe('- [ ] um\n- [ ] dois\n\nfora');
  });

  it.each([
    ['> dito', '> dito'],
    ['### Um', '### Um'],
    ['1. um', '1. um'],
    ['usa `npm` aqui', 'usa `npm` aqui'],
    ['foi ~~velho~~', 'foi ~~velho~~'],
  ])('%s', (typed, markdown) => {
    const note = open();
    type(note, typed);
    expect(content).toBe(markdown);
    // It is format, not the marks.
    expect(note.textContent).not.toMatch(/[>#`~]|1\./);
  });

  it('goes on below a rule', () => {
    const note = open();
    type(note, '--- ');
    type(note, 'depois');
    expect(content).toBe('---\n\ndepois');
  });

  it('turns an address into a link, and nothing that runs', () => {
    const note = open();
    type(note, 'ver https://exemplo.com/a, ');
    expect(note.querySelector('a')).toHaveAttribute('href', 'https://exemplo.com/a');
    expect(note.querySelector('a')).toHaveAttribute('rel', 'noopener noreferrer');
    type(note, 'javascript:alert(1) ');
    expect(note.querySelectorAll('a')).toHaveLength(1);
  });
});

describe('the menu of "/"', () => {
  it('filters without accents, moves with the arrows and applies with Enter', () => {
    const note = open();
    type(note, '/');
    expect(names()).toEqual([
      'Título 1',
      'Título 2',
      'Título 3',
      'Parágrafo',
      'Lista',
      'Lista numerada',
      'Caixa de marcar',
    ]);
    type(note, 'titulo');
    expect(names()).toHaveLength(3);
    fireEvent.keyDown(note, { key: 'ArrowUp' });
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Título 3');
    fireEvent.keyDown(note, { key: 'ArrowDown' });
    fireEvent.keyDown(note, { key: 'ArrowDown' });
    expect(note).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { selected: true }).id,
    );
    fireEvent.keyDown(note, { key: 'Enter' });
    expect(names()).toEqual([]);
    type(note, 'Plano');
    expect(content).toBe('## Plano');
  });

  it('leaves with Esc and keeps what was typed', () => {
    const note = open();
    type(note, '/li');
    expect(names()).toEqual(['Lista', 'Lista numerada']);
    fireEvent.keyDown(note, { key: 'Escape' });
    expect(names()).toEqual([]);
    type(note, 's');
    expect(names()).toEqual([]);
    expect(content).toBe('/lis');
  });

  it('is only for the beginning of a line of text', () => {
    type(open('a', [0, 1]), ' e/ou');
    expect(names()).toEqual([]);
  });
});

describe('the bar over the selection', () => {
  it('has the style, the link and the three formats', () => {
    open('um dois', [0, 0], [0, 2]);
    const bar = screen.getByRole('toolbar');
    expect([...bar.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))).toEqual([
      'Estilo do parágrafo',
      'Link',
      'Negrito',
      'Itálico',
      'Riscado',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Estilo do parágrafo' }));
    fireEvent.click(screen.getByRole('option', { name: 'Caixa de marcar' }));
    expect(content).toBe('- [ ] um dois');
  });

  it('refuses an address that runs something', () => {
    const note = open('um dois', [0, 0], [0, 2]);
    fireEvent.keyDown(note, { key: 'k', ctrlKey: true });
    const field = screen.getByRole('textbox', { name: 'Endereço do link' });
    fireEvent.change(field, { target: { value: 'javascript:alert(1)' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(field).toBeInvalid();
    expect(document.execCommand).not.toHaveBeenCalledWith('createLink', false, expect.anything());
    fireEvent.change(field, { target: { value: 'exemplo.com' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(document.execCommand).toHaveBeenCalledWith('createLink', false, 'https://exemplo.com');
  });
});

it('pastes format without colors, images or scripts', () => {
  const note = open();
  const html =
    '<h2 style="color:red">T</h2><img src=x onerror=alert(1)><script>alert(1)</script><ul><li><b>a</b></li></ul><p><a href="javascript:alert(1)">x</a> <a href="https://exemplo.com">y</a></p>';
  fireEvent(
    note,
    createEvent.paste(note, {
      clipboardData: { getData: (kind: string) => (kind === 'text/html' ? html : 'T a x y') },
    }),
  );
  expect(content).toBe('## T\n\n- **a**\n\nx [y](https://exemplo.com)');
  expect(note.querySelector('img, script, [style]')).toBeNull();
});

it('marks a box of the text that is being written', () => {
  const note = open('- [ ] um\n- [x] dois');
  // What the browser says of a click in the box, which is at the left of the text.
  fireEvent.keyDown(note, { key: 'Enter', ctrlKey: true });
  expect(content).toBe('- [x] um\n- [x] dois');
  expect(linesOf(note).map((line) => line.dataset.check)).toEqual(['done', 'done']);
});

describe('without writing', () => {
  it('is read only, with its placeholder', () => {
    const { rerender } = render(
      <TextEditor readOnly aria-label="Texto" placeholder="Nada" value="" onChange={vi.fn()} />,
    );
    const field = screen.getByRole('textbox', { name: 'Texto' });
    expect(field).toHaveAttribute('aria-readonly', 'true');
    expect(field).not.toHaveAttribute('contenteditable');
    expect(field).toHaveTextContent('Nada');
    rerender(<TextEditor readOnly aria-label="Texto" value="**a**" onChange={vi.fn()} />);
    expect(screen.getByText('a').localName).toBe('strong');
  });

  it('shows HTML as text, and marks a box changing only its line', () => {
    const change = vi.fn();
    render(<FormattedText text={'<b>a</b>\n\n* [ ] um\n* [X] dois'} onChange={change} />);
    expect(screen.getByText('<b>a</b>')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'um' }));
    expect(change).toHaveBeenCalledWith('<b>a</b>\n\n* [x] um\n* [X] dois');
  });
});
