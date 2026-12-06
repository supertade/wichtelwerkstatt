// Production origin: canonical and hreflang URLs always point here, also on previews.
export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

// The only indexable routes; every other page gets `noindex`. Keep public/sitemap.xml in sync.
export const publicPages = { '/': 'home', '/privacy': 'privacy', '/pick': 'pick' } as const;
export type PublicPath = keyof typeof publicPages;

export const isPublicPath = (pathname: string): pathname is PublicPath =>
  Object.hasOwn(publicPages, pathname);

/** Only these pages have the language in the URL (`pages/en/`); German, the default, has no prefix. */
export const localePath = (pathname: PublicPath, locale: string) =>
  `${locale === 'de' ? '' : `/${locale}`}${pathname === '/' ? '' : pathname}` || '/';

export const publicUrl = (pathname: PublicPath, locale: string) =>
  `${siteUrl}${localePath(pathname, locale)}`;

/** The indexable page a route renders, whatever its language: `/en/privacy` is `/privacy`. */
export const publicPathOf = (pathname: string): PublicPath | undefined => {
  const path = pathname.replace(/^\/en(?=\/|$)/, '') || '/';
  return isPublicPath(path) ? path : undefined;
};
