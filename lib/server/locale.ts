import { locales, type Locale } from '../schema/common';

const isLocale = (value: string | undefined): value is Locale =>
  locales.includes(value as Locale);

/**
 * The language for someone without an account setting: a manual switch (the `NEXT_LOCALE` cookie), else
 * `fallback`. German by default: the browser's language doesn't count, English is a switch away.
 */
export const preferredLocale = (headers: Headers | undefined, fallback: Locale = 'de'): Locale => {
  const cookie = headers?.get('cookie')?.match(/(?:^|;\s*)NEXT_LOCALE=([^;]+)/)?.[1];
  return isLocale(cookie) ? cookie : fallback;
};
