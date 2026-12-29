import { describe, expect, it } from 'vitest';
import { fieldOf, fields, people, rows } from '../fields/sample.testing';
import { columnsOf, duplicateColumn, withoutGone, type TableView } from './columns';
import { groupRows, lanesOf, moveRow, sortRows, summaryTexts } from './data';
import { allows, put } from './places';

const ids = (all: readonly { id: string }[]) => all.map(({ id }) => id).join('');

describe('sortRows', () => {
  it.each([
    ['name', false, 'dabc'],
    ['name', true, 'cbad'],
    ['hours', false, 'cbad'],
    ['hours', true, 'abcd'],
    ['budget', false, 'dbac'],
    ['start', false, 'cbad'],
    // In the order of the options.
    ['status', false, 'acbd'],
    ['owner', false, 'bacd'],
    ['manual', false, 'abcd'],
  ])('by %s, descending %s', (field, desc, order) => {
    expect(ids(sortRows(rows, fields, { field, desc }))).toBe(order);
  });
});

describe('groupRows', () => {
  it('has a part for each option, and one for what has no value', () => {
    const groups = groupRows(rows, {
      group: fieldOf('status'),
      total: { field: 'budget', summary: 'sum' },
      fields,
    });
    expect(groups.map(({ label, count, columnTotal }) => [label, count, columnTotal])).toEqual([
      ['Aberto', 2, 'R$ 1.500'],
      ['Em andamento', 1, 'R$ 980,50'],
      ['Concluído', 0, '—'],
      ['Sem situação', 1, 'R$ 200'],
    ]);
  });

  it('separates again, and says the lanes of a board', () => {
    const [open] = groupRows(rows, { group: fieldOf('status'), subgroup: fieldOf('owner') });
    expect(open!.subgroups!.map(({ label, rows: inside }) => [label, ids(inside)])).toEqual([
      ['Pessoa Exemplo', 'a'],
      ['Sem responsável', 'c'],
    ]);
    // By name, whatever the order of the rows.
    expect(lanesOf(rows, fieldOf('owner')).map(({ label }) => label)).toEqual([
      'Outra Pessoa',
      'Pessoa Exemplo',
      'Sem responsável',
    ]);
  });
});

it('calculates the foot of the columns', () => {
  const columns = columnsOf({ visible: ['budget', 'hours', 'start', 'tags'], labels: {} }, fields);
  expect(
    summaryTexts(rows, columns, { budget: 'average', hours: 'max', start: 'min', tags: 'unique' }),
  ).toEqual({ budget: 'R$ 893,50', hours: '40', start: '30/11/2026', tags: '2' });
});

describe('moveRow', () => {
  const group = fieldOf('status');
  const groups = groupRows(rows, { group });

  it('takes a row to another group, between its new neighbours', () => {
    const moved = moveRow(rows, 'd', { group: groups[0]!, sub: null }, 1, { group });
    expect(ids(moved)).toBe('abdc');
    expect(moved[2]!.values.status).toBe('open');
  });

  it('inside the group only the order changes', () => {
    const moved = moveRow(rows, 'a', { group: groups[0]!, sub: null }, 1, { group });
    expect(ids(moved)).toBe('bcad');
    expect(moved[2]!.values).toEqual(rows[0]!.values);
  });

  it('of several values only the first one changes', () => {
    const tags = fieldOf('tags');
    const [web, app] = groupRows(rows, { group: tags });
    expect(ids(web!.rows)).toBe('a');
    const row = { ...rows[0]!, values: { tags: ['web', 'other'] } };
    const [moved] = moveRow([row], 'a', { group: { ...app!, rows: [] }, sub: null }, 0, {
      group: tags,
    });
    expect(moved!.values.tags).toEqual(['app', 'other']);
  });

  it('a group of records gives the record', () => {
    const owner = fieldOf('owner');
    const [, first] = groupRows(rows, { group: owner });
    const moved = moveRow(rows, 'd', { group: first!, sub: null }, 0, { group: owner });
    expect(moved.find(({ id }) => id === 'd')!.values.owner).toEqual(people[0]);
  });
});

it('puts a row in its new place on the screen, with the counts', () => {
  const groups = groupRows(rows, { group: fieldOf('status') });
  const next = put(groups, { id: 'a', to: { group: groups[1]!, sub: null }, position: 1 });
  expect(next.map((group) => [ids(group.rows), group.count])).toEqual([
    ['c', 1],
    ['ba', 2],
    ['', 0],
    ['d', 1],
  ]);
  const [from, to] = groups.map((group) => ({ group, sub: null }));
  expect(allows({ manual: false, group: true, sub: false }, from!, to!)).toBe(true);
  expect(allows({ manual: false, group: true, sub: false }, from!, from!)).toBe(false);
});

describe('columns', () => {
  const view: TableView = {
    visible: ['name', 'budget', 'hours'],
    labels: { budget: 'Previsto' },
    widths: { budget: 150 },
    summaries: { budget: 'sum' },
    sort: { field: 'name', desc: false },
  };
  it('a copy goes to the right, with the name, the summary and the width of the first', () => {
    const next = { ...view, ...duplicateColumn(view, 'budget') };
    expect(next.visible).toEqual(['name', 'budget', 'budget#2', 'hours']);
    expect(next.labels['budget#2']).toBe('Previsto');
    expect(next.widths['budget#2']).toBe(150);
    expect(next.summaries['budget#2']).toBe('sum');
    expect(columnsOf(next, fields).map(({ field }) => field.key)).toEqual([
      'name',
      'budget',
      'budget',
      'hours',
    ]);
  });
  it('what was given to a column leaves with it', () => {
    expect(withoutGone(view, { visible: ['name', 'hours'] })).toEqual({
      visible: ['name', 'hours'],
      labels: {},
      widths: {},
      summaries: {},
    });
  });
});
