import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';
import { fields, rows } from '../fields/sample.testing';
import { applyFilters, conditionsOf, FilterBar, type FilterRule } from '.';

let last: FilterRule[] = [];
function Screen() {
  const [rules, setRules] = useState<FilterRule[]>([]);
  return (
    <>
      <FilterBar
        title="Filtrar projetos"
        conditions={conditionsOf(fields, rows)}
        rules={rules}
        onChange={(next) => {
          last = next;
          setRules(next);
        }}
      />
      <ul>
        {applyFilters(rows, fields, rules).map((row) => (
          <li key={row.id}>{row.name}</li>
        ))}
      </ul>
    </>
  );
}
const shown = () => within(screen.getByRole('list')).getAllByRole('listitem').length;

it('adds a filter by a choice, changes its operator and clears it', async () => {
  const user = userEvent.setup();
  render(<Screen />);
  await user.click(screen.getByRole('button', { name: 'Filtrar projetos' }));
  await user.keyboard('situa{Enter}');
  await user.click(await screen.findByRole('option', { name: 'Aberto' }));
  expect(last).toEqual([{ field: 'status', op: 'in', value: 'open' }]);
  expect(shown()).toBe(2);
  await user.keyboard('{Escape}');

  await user.click(screen.getByRole('button', { name: 'Operador de Situação: Inclui' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Não existe' }));
  expect(shown()).toBe(1);
  await user.click(screen.getByRole('button', { name: 'Limpar' }));
  await waitFor(() => expect(shown()).toBe(4));
  expect(last).toEqual([]);
});

it('a text no field has looks in the names, and an amount is typed', async () => {
  const user = userEvent.setup();
  render(<Screen />);
  await user.click(screen.getByRole('button', { name: 'Filtrar projetos' }));
  await user.keyboard('aurora{Enter}');
  expect(last).toEqual([{ field: 'name', op: 'contains', value: 'aurora' }]);

  await user.click(screen.getByRole('button', { name: 'Adicionar filtro' }));
  await user.keyboard('orçamento{Enter}');
  const value = await screen.findByRole('textbox', { name: 'Valor de Orçamento' });
  await waitFor(() => expect(value).toHaveFocus());
  await user.keyboard('1500{Enter}');
  expect(last[1]).toEqual({ field: 'budget', op: 'equals', value: '1500' });
  expect(shown()).toBe(1);
});
