import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { useRef, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { before, type } from './typing.testing';
import { select, type Place } from './note-dom';
import { NoteEditor, NoteToolbar } from './note-editor';

let content = '';

function Editor({ start }: { start: string }) {
  const note = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(start);
  return (
    <>
      <NoteToolbar note={note} />
      <NoteEditor
        ref={note}
        label="MEMORY.md"
        value={value}
        onChange={(next) => {
          content = next;
          setValue(next);
        }}
      />
    </>
  );
}

/** The editor with this text, and what is selected in it: [line, characters before]. */
function open(start: string, from: [number, number], to = from) {
  content = start;
  render(<Editor start={start} />);
  const note = screen.getByRole('textbox');
  const place = ([line, at]: [number, number]): Place => ({ line, at });
  note.focus();
  select(note, place(from), place(to));
  return note;
}

const enter = (note: HTMLElement) => before(note, 'insertParagraph');
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  document.execCommand = vi.fn(() => true);
  document.queryCommandState = vi.fn(() => false);
});

describe('writing Markdown', () => {
  it('turns the marks into format while they are written', () => {
    const note = open('', [0, 0]);
    type(note, '# Um');
    enter(note);
    type(note, 'com **forte**');
    enter(note);
    type(note, 'e *leve*');
    enter(note);
    type(note, '- a');
    enter(note);
    fireEvent.keyDown(note, { key: 'Tab' });
    type(note, 'b');
    expect(note.innerHTML).toBe(
      '<h1>Um</h1><p>com <strong>forte</strong></p><p>e <em>leve</em></p><ul><li>a<ul><li>b</li></ul></li></ul>',
    );
    expect(content).toBe('# Um\n\ncom **forte**\n\ne *leve*\n\n- a\n  - b\n');
  });

  it('leaves the list with Enter in an empty item', () => {
    const note = open('1. a\n', [0, 1]);
    enter(note);
    enter(note);
    type(note, 'fora');
    expect(content).toBe('1. a\n\nfora\n');
  });

  it('goes on in the same block inside code, and does not format there', () => {
    const note = open('```\na\n```\n', [0, 5]);
    enter(note);
    type(note, '*b*');
    expect(content).toBe('```\na\n*b*\n```\n');
  });
});

describe('the edges of a line', () => {
  it.each<[string, string, [number, number], string, string]>([
    ['a title becomes text', '# T\n', [0, 0], 'deleteContentBackward', 'T\n'],
    ['text joins the title', '# T\n\na **b**\n', [1, 0], 'deleteContentBackward', '# Ta **b**\n'],
    [
      'an item leaves the list',
      '- a\n- b\n- c\n',
      [1, 0],
      'deleteContentBackward',
      '- a\n\nb\n\n- c\n',
    ],
    [
      'an inner item goes up',
      '- a\n  - b\n  - c\n',
      [1, 0],
      'deleteContentBackward',
      '- a\n- b\n  - c\n',
    ],
    ['the next line comes up', 'a\n\n- b\n- c\n', [0, 1], 'deleteContentForward', 'ab\n\n- c\n'],
    ['Enter before a title is a line of text', '# T\n', [0, 0], 'insertParagraph', '\n\n# T\n'],
  ])('%s', (_name, start, caret, inputType, result) => {
    before(open(start, caret), inputType);
    expect(content).toBe(result);
  });
});

describe('several lines', () => {
  const start = 'um\n\n- a\n  - b\n\nfim\n';

  it('are erased and replaced by what is typed', () => {
    type(open(start, [0, 1], [2, 1]), 'X');
    expect(content).toBe('uX\n\nfim\n');
  });

  it('leave a line of text when the title goes with them', () => {
    before(open('# T\n\num\n', [0, 0], [1, 2]), 'deleteContentBackward');
    expect(content).toBe('');
  });

  it('become titles, a list and text again', () => {
    open(start, [0, 0], [3, 3]);
    press('Título 2');
    expect(content).toBe('## um\n\n## a\n\n## b\n\n## fim\n');
    press('Lista numerada');
    expect(content).toBe('1. um\n2. a\n3. b\n4. fim\n');
    press('Lista numerada');
    expect(content).toBe('um\n\na\n\nb\n\nfim\n');
  });
});

describe('copy and paste', () => {
  const clipboard = (note: HTMLElement, kind: 'copy' | 'paste', text = '') => {
    const data = new Map([['text/plain', text]]);
    const clipboardData = {
      getData: (type: string) => data.get(type) ?? '',
      setData: (type: string, value: string) => data.set(type, value),
    };
    fireEvent(note, createEvent[kind](note, { clipboardData }));
    return data.get('text/plain');
  };

  it('pastes Markdown with its format', () => {
    const note = open('antes depois\n', [0, 5]);
    clipboard(note, 'paste', '# T\r\n\r\n- <x> **b**\r\n\r\nfim');
    expect(note.innerHTML).toBe(
      '<p>antes</p><h1>T</h1><ul><li>&lt;x&gt; <strong>b</strong></li></ul><p>fim depois</p>',
    );
  });

  it('pastes items in the list, and a line in the line', () => {
    const note = open('- a\n- b\n', [0, 1]);
    clipboard(note, 'paste', '•\tx\r\n•\ty');
    clipboard(note, 'paste', ' *z*');
    expect(content).toBe('- a\n- x\n- y *z*\n- b\n');
  });

  it('pastes a table on its own, away from the text around', () => {
    clipboard(open('- ab\n- c\n', [0, 1]), 'paste', '| 1 | 2 |\n| --- | --- |');
    expect(content).toBe('- a\n\n| 1 | 2 |\n| --- | --- |\n\n- b\n- c\n');
  });

  it('copies Markdown as text', () => {
    const start = '# T\n\num **b**\n\n1. a\n2. c';
    expect(clipboard(open(start, [0, 0], [3, 1]), 'copy')).toBe(start);
  });
});

it('undoes and redoes, also what the buttons did', () => {
  const note = open('* a\n\n\nb\n', [2, 1]);
  type(note, 'cd');
  press('Título 1');
  expect(content).toBe('* a\n\n\n# bcd\n');
  fireEvent.keyDown(note, { key: 'z', ctrlKey: true });
  expect(content).toBe('* a\n\n\nbcd\n');
  before(note, 'historyUndo');
  expect(content).toBe('* a\n\n\nb\n');
  fireEvent.keyDown(note, { key: 'y', ctrlKey: true });
  fireEvent.keyDown(note, { key: 'Z', ctrlKey: true, shiftKey: true });
  expect(content).toBe('* a\n\n\n# bcd\n');
});
