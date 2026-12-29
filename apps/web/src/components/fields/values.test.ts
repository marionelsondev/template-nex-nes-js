import { describe, expect, it } from 'vitest';
import { dateLabel, formatDateLayout, readDay, resolveDate } from './dates';
import { formatMoney, groupTyped } from './format';
import { fieldOf } from './sample.testing';
import { draftOf, readNumber, readValue } from './values';

const MONDAY = '2026-12-28';

describe('dates that follow the calendar', () => {
  it.each([
    ['today', '2026-12-28'],
    ['next-monday', '2027-01-04'],
    ['next-friday', '2027-01-01'],
    ['start-previous-week', '2026-12-21'],
    ['end-next-month', '2027-01-31'],
    ['start-quarter', '2026-10-01'],
    ['2-month', '2027-02-28'],
    ['-7-days', '2026-12-21'],
    ['2026-02-03', '2026-02-03'],
  ])('%s is %s', (value, day) => {
    expect(resolveDate(value, MONDAY)).toBe(day);
  });
  it('are read as they are written', () => {
    expect(dateLabel('-7-days')).toBe('Há 7 dias');
    expect(dateLabel('2026-12-28')).toBe('28/12/2026');
    expect(readDay('5/1/27', MONDAY)).toBe('2027-01-05');
    expect(readDay('Amanhã', MONDAY)).toBe('2026-12-29');
    expect(readDay('31/02', MONDAY)).toBeNull();
  });
});

it('writes a date as the layout asks', () => {
  const now = new Date('2026-12-28T12:00:00');
  expect(formatDateLayout('2027-01-05', 'relativeShort', now)).toBe('em 8d');
  expect(formatDateLayout('2027-01-05', 'short', now)).toBe('5 jan 2027');
});

it('reads numbers with either separator', () => {
  expect(['1.234,5', '1234.5', '12%', 'R$ 1.500', '1,2,3', ''].map(readNumber)).toEqual([
    1234.5,
    1234.5,
    12,
    1500,
    null,
    null,
  ]);
  expect(formatMoney({ cents: 158_050, currency: 'BRL' })).toBe('R$ 1.580,50');
  expect(groupTyped('15000', '1.500')).toBe('15.000');
});

describe('readValue', () => {
  it('turns what was typed into the value of the field, and back', () => {
    const budget = fieldOf('budget');
    const value = readValue(budget, '1.580,50');
    expect(value).toEqual({ cents: 158_050, currency: 'BRL' });
    expect(draftOf(budget, value)).toBe('1.580,50');
    expect(readValue(fieldOf('start'), '05/01/2027')).toBe('2027-01-05');
    expect(readValue(fieldOf('site'), 'example.com')).toBe('https://example.com');
    expect(readValue(fieldOf('tags'), [])).toBeNull();
  });
  it('says why it cannot', () => {
    expect(() => readValue(fieldOf('name'), ' ')).toThrow('Preencha Nome.');
    expect(() => readValue(fieldOf('hours'), 'muitas')).toThrow('Digite um número');
  });
});
