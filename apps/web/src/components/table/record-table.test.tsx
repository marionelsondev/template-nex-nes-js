import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { readValue, type RecordRow } from '../fields';
import { fieldOf, fields, rows as start } from '../fields/sample.testing';
import {
  groupRows,
  RecordTable,
  SelectionBar,
  sortRows,
  summaryTexts,
  useTableView,
  type RecordTableProps,
} from '.';

const shown = fields.slice(0, 5);
function Screen({
  grouped = false,
  onAdd = () => Promise.resolve(),
}: {
  grouped?: boolean;
  onAdd?: RecordTableProps['onAdd'];
}) {
  const [rows, setRows] = useState<readonly RecordRow[]>(start);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const { view, columns, tableProps } = useTableView(shown, { summaries: { budget: 'sum' } });
  const group = grouped ? fieldOf('status') : null;
  return (
    <>
      <RecordTable
        label="Projetos"
        words={{ add: 'Adicionar projeto', name: 'Nome do projeto' }}
        {...tableProps}
        group={group}
        groups={groupRows(sortRows(rows, fields, view.sort), { group, canCreate: true })}
        summaryTexts={summaryTexts(rows, columns, view.summaries)}
        selected={selected}
        onSelect={setSelected}
        onSave={(row, field, value) => {
          const next = readValue(field, value, row.values[field.key]);
          setRows((all) =>
            all.map((one) => {
              if (one.id !== row.id) return one;
              if (field.key === 'name') return { ...one, name: next as string };
              return { ...one, values: { ...one.values, [field.key]: next } };
            }),
          );
          return Promise.resolve();
        }}
        onAdd={onAdd}
      />
      <SelectionBar count={selected.size} onClear={() => setSelected(new Set())}>
        {null}
      </SelectionBar>
    </>
  );
}
const names = () =>
  screen
    .getAllByRole('checkbox', { name: /^Selecionar (?!todas)/ })
    .map((box) => box.getAttribute('aria-label')!.replace('Selecionar ', ''));
const cell = () => {
  const at = document.activeElement!;
  return [
    at.closest('[role=row]')!.getAttribute('data-line')!.split(':').at(-1),
    at.getAttribute('data-column'),
  ];
};

it('orders, walks with the keyboard, edits in place and adds up the column', async () => {
  const user = userEvent.setup();
  render(<Screen />);
  expect(names()).toEqual(['Ação Delta', 'Projeto Aurora', 'Projeto Brisa', 'Projeto Cais']);
  await user.click(screen.getByRole('button', { name: 'Ordenar por Nome' }));
  expect(names()[0]).toBe('Projeto Cais');
  expect(screen.getByRole('button', { name: /Soma: R\$ 2\.680,50/ })).toBeInTheDocument();

  const grid = screen.getByRole('grid', { name: 'Projetos' });
  grid.querySelector<HTMLElement>('[data-line="row::a"] [data-column="1"]')!.focus();
  await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
  expect(cell()).toEqual(['a', '4']);
  await user.keyboard('2000{Enter}');
  await screen.findByRole('button', { name: /Soma: R\$ 3\.180,50/ });
  await waitFor(() => expect(cell()).toEqual(['a', '4']));
});

it('selects an interval, and the bar lets it go', async () => {
  const user = userEvent.setup();
  render(<Screen />);
  const box = (name: string) => screen.getByRole('checkbox', { name: `Selecionar ${name}` });
  fireEvent.click(box('Ação Delta'));
  fireEvent.click(box('Projeto Brisa'), { shiftKey: true });
  expect(await screen.findByText('3 selecionados')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Limpar a seleção' }));
  expect(box('Ação Delta')).not.toBeChecked();
});

it('hides a column by its menu, and creates inside a group', async () => {
  const user = userEvent.setup();
  const onAdd = vi.fn(() => Promise.resolve());
  render(<Screen grouped onAdd={onAdd} />);
  await user.click(screen.getByRole('button', { name: 'Horas' }));
  await user.click(
    within(await screen.findByRole('dialog', { name: 'Coluna Horas' })).getByRole('button', {
      name: 'Tirar da visão',
    }),
  );
  expect(screen.queryByRole('columnheader', { name: /Horas/ })).toBeNull();

  const heading = screen
    .getByRole('grid')
    .querySelector<HTMLElement>('[data-line="heading:open"]')!;
  await user.click(within(heading).getByRole('button', { name: /Adicionar/ }));
  await user.keyboard('Projeto Novo{Enter}');
  expect(onAdd).toHaveBeenCalledExactlyOnceWith('Projeto Novo', 'open', undefined);
});
