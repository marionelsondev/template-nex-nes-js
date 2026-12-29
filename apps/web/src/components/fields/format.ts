import type { FieldType, MoneyValue } from './types';

/** How the values are written, in Portuguese. */

const LOCALE = 'pt-BR';
export const DEFAULT_CURRENCY = 'BRL';

export const formatNumber = (value: number): string =>
  value.toLocaleString(LOCALE, { maximumFractionDigits: 6 });

const symbols = new Map<string, string>();
/** "R$", "US$", "€". A currency without a symbol shows its code. */
export function currencySymbol(currency: string = DEFAULT_CURRENCY): string {
  let symbol = symbols.get(currency);
  if (symbol === undefined) {
    try {
      symbol = new Intl.NumberFormat(LOCALE, { style: 'currency', currency })
        .formatToParts(0)
        .find((part) => part.type === 'currency')?.value;
    } catch {
      // Not a code of three letters.
    }
    symbol ??= currency;
    symbols.set(currency, symbol);
  }
  return symbol;
}

/** An amount as the field to type it shows: "1.580" or, with cents, "1.580,50". */
export function amountText(cents: number): string {
  const whole = Math.trunc(Math.abs(cents) / 100).toLocaleString(LOCALE);
  const rest = Math.abs(cents) % 100;
  return `${cents < 0 ? '-' : ''}${whole}${rest ? `,${String(rest).padStart(2, '0')}` : ''}`;
}

/** Only a ",00" is left out: "R$ 1.580", "R$ 1.580,50", "-R$ 20". */
export function formatMoney({ cents, currency }: MoneyValue): string {
  return `${cents < 0 ? '-' : ''}${currencySymbol(currency)} ${amountText(Math.abs(cents))}`;
}

/** An amount still as typed, with its currency. What already names one stays as it is. */
export function typedMoney(typed: string, currency?: string): string {
  if (/[\p{L}\p{Sc}]/u.test(typed)) return typed;
  // The cents are two digits, and round amounts have none.
  const text = typed
    .trim()
    .replace(/,(\d{0,2})$/, (all, cents: string) => (Number(cents) ? all.padEnd(3, '0') : ''));
  return `${currencySymbol(currency)} ${text || '0'}`;
}

/** An address without what everybody knows: "exemplo.com/pagina". */
export const linkText = (link: string): string =>
  link.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');

/** "1500000,5" as "1.500.000,5", or null when it is not only an amount. */
function grouped(text: string): string | null {
  const parts = /^(-?)(\d+)(,\d*)?$/.exec(text.replaceAll('.', ''));
  if (!parts) return null;
  const [, sign, whole, rest = ''] = parts;
  return sign + whole!.replaceAll(/\B(?=(\d{3})+$)/g, '.') + rest;
}

/**
 * Separates the thousands of an amount while it is typed. A separator the person types stays where
 * it is ("12.5" may be a decimal one).
 */
export function groupTyped(next: string, before: string): string {
  const separators = (text: string) => text.split('.').length;
  if (separators(next) > separators(before)) return next;
  if (before && grouped(before) !== before) return next;
  return grouped(next) ?? next;
}

const typed: FieldType[] = [
  'text',
  'longText',
  'link',
  'email',
  'phone',
  'location',
  'number',
  'percent',
  'money',
  'date',
  'datetime',
  'time',
];
/** Types whose editor is a text: the first letter pressed on the cell already goes in it. */
export const isTyped = (type: FieldType) => typed.includes(type);
