import type { Locale, locales } from '@/lib/schema/common';

export const localeCookie = 'NEXT_LOCALE';

// App pages and the server (a new account's language, the join page) read this before Accept-Language.
export const rememberLocale = (locale: string) => {
  const secure = location.protocol === 'https:' ? '; secure' : '';
  document.cookie = `${localeCookie}=${locale}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax${secure}`;
};

/**
 * A remembered switch (`NEXT_LOCALE`: the account's language, once signed in), else German. The browser's
 * language doesn't count: German is the default, English a switch away.
 * Self-contained: `localeScript` inlines its source to run before the first paint.
 */
export function browserLocale(): Locale {
  const supported: typeof locales = ['de', 'en'];
  const cookie = document.cookie.match(/(?:^|;\s*)NEXT_LOCALE=([^;]+)/)?.[1];
  return supported.includes(cookie as Locale) ? (cookie as Locale) : 'de';
}

/**
 * For app pages, whose static HTML is German: hides the page before the first paint when the
 * visitor switched to another language, until `_app` has rendered it (`data-locale-pending`).
 */
export const localeScript = `if((${browserLocale})()!=='de')document.documentElement.setAttribute('data-locale-pending','')`;
