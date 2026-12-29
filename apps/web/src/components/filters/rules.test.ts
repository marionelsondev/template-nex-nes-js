import { describe, expect, it } from 'vitest';
import type { FilterOperator } from '../fields';
import { fieldOf, fields, rows } from '../fields/sample.testing';
import { applyFilters, conditionsOf, ruleAmount, ruleMoney, withOperator } from './rules';

const TODAY = '2026-12-28';
const ids = (field: string, op: FilterOperator, value = '', to?: string) =>
  applyFilters(rows, fields, [{ field, op, value, ...(to && { to }) }], TODAY)
    .map(({ id }) => id)
    .join('');

describe('applyFilters', () => {
  it.each<[string, FilterOperator, string, string]>([
    ['name', 'contains', 'acao', 'd'],
    ['name', 'notContains', 'PROJETO', 'd'],
    ['name', 'startsWith', 'proj', 'abc'],
    ['name', 'endsWith', 'cais', 'c'],
    ['name', 'equals', 'projeto brisa', 'b'],
    ['name', 'notEquals', 'projeto brisa', 'acd'],
    ['name', 'in', 'Projeto Cais, Ação Delta', 'cd'],
    ['name', 'containsAny', 'aurora, brisa', 'ab'],
    ['email', 'exists', '', 'a'],
    ['email', 'missing', '', 'bcd'],
    ['hours', 'greater', '12', 'ab'],
    ['hours', 'less', '12,5', 'c'],
    ['hours', 'equals', '12,5', 'b'],
    ['hours', 'notEquals', '7', 'abd'],
    ['hours', 'greater', 'muito', ''],
    ['budget', 'greater', '1.000', 'a'],
    ['budget', 'less', 'R$ 980,50', 'd'],
    ['status', 'in', 'open,done', 'ac'],
    ['status', 'notIn', 'open', 'bd'],
    ['status', 'in', 'doing,(none)', 'bd'],
    ['tags', 'in', 'app', 'ab'],
    ['tags', 'notIn', 'web', 'bcd'],
    ['owner', 'in', 'p1', 'a'],
    ['owner', 'contains', 'outra', 'b'],
    ['active', 'equals', 'false', 'bcd'],
    ['start', 'on', 'today', 'b'],
    ['start', 'before', 'start-month', 'c'],
    ['start', 'since', '2026-12-28', 'ab'],
    ['start', 'after', 'today', 'a'],
    ['start', 'until', 'today', 'bc'],
  ])('%s %s "%s" keeps %s', (field, op, value, kept) => {
    expect(ids(field, op, value)).toBe(kept);
  });

  it('between takes both ends', () => {
    expect(ids('start', 'between', '2026-11-30', 'today')).toBe('bc');
  });

  it('asks for all the rules, and an unfinished one or one of a gone field counts for nothing', () => {
    const all = applyFilters(rows, fields, [
      { field: 'status', op: 'in', value: 'open' },
      { field: 'hours', op: 'greater', value: '10' },
      { field: 'name', op: 'contains', value: ' ' },
      { field: 'start', op: 'between', value: 'today' },
      { field: 'gone', op: 'exists', value: '' },
    ]);
    expect(all.map(({ id }) => id)).toEqual(['a']);
  });
});

it('offers, for each field, what its type can be asked', () => {
  const conditions = conditionsOf(
    [...fields, { ...fieldOf('hours'), key: 'none', operators: [] }],
    rows,
  );
  const of = (key: string) => conditions.find(({ field }) => field === key);
  expect(conditions).toHaveLength(fields.length);
  expect(of('status')!.choices!.map(({ label }) => label)).toEqual([
    'Aberto',
    'Em andamento',
    'Concluído',
    'Vazio',
  ]);
  // The people the rows have.
  expect(of('owner')!.choices!.map(({ label }) => label)).toEqual([
    'Outra Pessoa',
    'Pessoa Exemplo',
    'Vazio',
  ]);
  expect(of('active')!.operators).toEqual(['equals', 'notEquals']);
});

it('another operator keeps what still says something of the value', () => {
  const [status] = conditionsOf([fieldOf('status')]);
  const rule = { field: 'status', op: 'in' as const, value: 'open,done' };
  expect(withOperator(rule, 'notIn', status!).value).toBe('open,done');
  expect(withOperator(rule, 'equals', status!).value).toBe('open');
  expect(withOperator(rule, 'exists', status!).value).toBe('');
});

it('writes the amount of a rule', () => {
  expect(ruleAmount('12345.6')).toBe('12.345,60');
  expect(ruleMoney('1500')).toBe('R$ 1.500');
  expect(ruleMoney('nada')).toBe('nada');
});
