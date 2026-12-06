import { ThemeScript } from '@/components/account/theme-script';
import { WichtelLogo } from '@/components/wichtel-logo';
import { AppHeader } from '@/components/shell/app-header';
import { FlowPage, MessageCard } from '@/components/shell/flow-page';
import { buttonVariants } from '@/components/ui/button';
import { preferredLocale } from '@/lib/server/locale';
import { headers } from 'next/headers';
import type { CSSProperties } from 'react';
import { bodyFont, handFont, headingFont } from '../styles/fonts';
import '../styles/globals.css';

/**
 * With app/ there (the gift day stream, 97), unknown URLs get the App Router's 404 instead of pages/404.tsx. ErrorPage
 * needs the Pages Router, so this is its card with a plain header. The font variables are set here, as HeadingFont
 * (styled-jsx) only runs in the Pages Router.
 */
const fontVariables = {
  '--font-heading-family': headingFont.style.fontFamily,
  '--font-body-family': bodyFont.style.fontFamily,
  '--font-hand-family': handFont.style.fontFamily,
} as CSSProperties;

export default async function GlobalNotFound() {
  const locale = preferredLocale(await headers());
  const t = (await import(`../messages/${locale}/errors.json`)).default;
  const { description } = (await import(`../messages/${locale}/shell.json`)).default;
  return (
    <html lang={locale} style={fontVariables}>
      <head>
        <ThemeScript />
        <title>{`${t['not-found'].title} · Wichtelpost`}</title>
        <meta name="description" content={description} />
      </head>
      <body>
        <AppHeader>
          <a href="/" className="mr-auto flex min-h-11 items-center gap-2 text-ink no-underline">
            <WichtelLogo aria-hidden="true" className="size-10" />
            <span className="font-heading text-2xl">Wichtelpost</span>
          </a>
        </AppHeader>
        <main className="px-5 pt-[34px] pb-12">
          <FlowPage
            eyebrow={
              <span className="flex items-center gap-3">
                <WichtelLogo aria-hidden="true" className="size-12 -rotate-12" />
                {t.status.replace('{code}', '404')}
              </span>
            }
            title={t['not-found'].title}
          >
            <MessageCard
              actions={
                <a href="/" className={buttonVariants()}>
                  {t.home}
                </a>
              }
            >
              <p>{t['not-found'].description}</p>
            </MessageCard>
          </FlowPage>
        </main>
      </body>
    </html>
  );
}
