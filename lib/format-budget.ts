import type { Price } from './schema/common';

/** "25 €" or a range with the currency once, "30–50 €". Amounts are cents. */
export const formatBudget = ({ currency, amount, maxAmount }: Price, locale: string): string => {
  const range = maxAmount !== undefined && maxAmount !== amount;
  const cents = range ? (amount % 100 || maxAmount % 100) : amount % 100;
  const format = new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: cents ? 2 : 0, minimumFractionDigits: cents ? 2 : 0 });
  return range ? format.formatRange(amount / 100, maxAmount / 100) : format.format(amount / 100);
};

/** The currencies the wish price and budget pickers offer. */
export const CURRENCIES: readonly string[] = ['EUR', 'USD', 'GBP', 'CHF', 'SEK', 'DKK', 'NOK', 'PLN'];

/** Cents from an amount as typed: "12.5" or "12,50". */
export const toCents = (major: string) => Math.round(Number(major.replace(',', '.')) * 100);

/** Cents as a price field's text. */
export const toMajor = (cents: number) => String(cents / 100);
