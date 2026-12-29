import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import type { RecordRow } from '../fields';
import { fieldOf, fields, rows as start } from '../fields/sample.testing';
import { groupRows, moveRow } from '../table';
import { inPlace, RecordBoard } from '.';

const group = fieldOf('status');
const total = { field: 'budget', summary: 'sum' } as const;
const onProblem = vi.fn();

function Screen({ refuses = false }: { refuses?: boolean }) {
  const [rows, setRows] = useState<readonly RecordRow[]>(start);
  return (
    <RecordBoard
      label="Projetos"
      addLabel="Adicionar projeto"
      groups={groupRows(rows, { group, canCreate: true, total, fields })}
      groupField={group}
      fields={[fieldOf('hours')]}
      width={280}
      compact={false}
      moves={{ manual: true, group: true, sub: false }}
      selected={new Set()}
      total={total}
      totalFields={[fieldOf('budget')]}
      onTotal={vi.fn()}
      onSelect={vi.fn()}
      onProblem={onProblem}
      onSave={() => Promise.resolve()}
      onAdd={(name, to) => {
        setRows((all) => [...all, inPlace({ id: 'new', name, values: {} }, to, group, null)]);
        return Promise.resolve();
      }}
      onMove={(row, to, position) => {
        if (refuses) return Promise.reject(new Error('Este projeto não pode mudar.'));
        setRows((all) => moveRow(all, row.id, to, position, { group }));
        return Promise.resolve();
      }}
    />
  );
}
const cards = (column: string) =>
  within(screen.getByRole('list', { name: column }))
    .queryAllByRole('listitem')
    .map((card) => card.querySelector('article')?.textContent ?? '');
const holds = (column: string, name: string) => cards(column).some((text) => text.includes(name));

it('moves a card with the keyboard, and the totals follow', async () => {
  const user = userEvent.setup();
  render(<Screen />);
  expect(screen.getByRole('button', { name: /R\$ 1\.500/ })).toBeInTheDocument();
  expect(holds('Aberto', 'Projeto Aurora')).toBe(true);
  act(() => screen.getByRole('button', { name: 'Mover Projeto Aurora' }).focus());
  await user.keyboard('{Enter}{ArrowRight}{Enter}');
  await waitFor(() => expect(holds('Em andamento', 'Projeto Aurora')).toBe(true));
  expect(await screen.findByRole('button', { name: /R\$ 2\.480,50/ })).toBeInTheDocument();
});

it('a refused card goes back, and says why', async () => {
  const user = userEvent.setup();
  render(<Screen refuses />);
  act(() => screen.getByRole('button', { name: 'Mover Projeto Aurora' }).focus());
  await user.keyboard('{Enter}{ArrowRight}{Enter}');
  await waitFor(() => expect(onProblem).toHaveBeenCalledWith('Este projeto não pode mudar.'));
  expect(holds('Aberto', 'Projeto Aurora')).toBe(true);
});

it('creates a card in the column where it was asked', async () => {
  const user = userEvent.setup();
  render(<Screen />);
  await user.click(screen.getAllByRole('button', { name: /Adicionar projeto/ }).at(-1)!);
  await user.keyboard('Projeto Novo{Enter}');
  await waitFor(() => expect(holds('Sem situação', 'Projeto Novo')).toBe(true));
});
