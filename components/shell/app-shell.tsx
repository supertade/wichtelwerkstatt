import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import { useState, ViewTransition, type ReactNode } from 'react';
import { AppHeader } from './app-header';
import { AppNav } from './app-nav';
import { DesktopNav } from './desktop-nav';
import { Footer } from './footer';
import { Header } from './header';
import { HeaderBarContext } from './header-bar';
import { LogoLink } from './logo-link';
import { UserBadge } from './user-badge';
import { usePreferredLocale } from './use-preferred-locale';

const SkipLink = () => {
  const t = useTranslations('shell');
  return (
    <a
      href="#main"
      className="sr-only bg-surface font-semibold text-ink bordered focus:not-sr-only focus:px-4 focus:py-3 focus:fixed focus:top-2 focus:left-2 focus:z-50"
    >
      {t('skip-to-content')}
    </a>
  );
};

// Named, because React only runs enter/exit for a ViewTransition with no DOM element above it in
// the swapped tree; each page has one <main>, so the old and new ones always pair up.
const Main = ({ wide, desktop, children }: { wide: boolean; desktop: boolean; children: ReactNode }) => (
  <ViewTransition name="page" share="page" default="none">
    <main
      id="main"
      tabIndex={-1}
      className={cn(
        'w-full flex-1 outline-none',
        !wide && 'mx-auto max-w-xl px-5 pt-[34px] pb-12',
        !wide && desktop && 'lg:max-w-[1200px] lg:px-8 lg:pt-14 lg:pb-20'
      )}
    >
      {children}
    </main>
  </ViewTransition>
);

type AppShellProps = {
  app?: boolean;
  wide?: boolean;
  /** From lg, the 1200px column of design/wichtelpost-web (pages drawn for the web); others stay a phone-wide column. */
  desktop?: boolean;
  /** Replaces what sits in the header bar (e.g. a back button on group pages). */
  bar?: ReactNode;
  children: ReactNode;
};

/**
 * `app`: a signed-in page, with the app navigation at the bottom. It doesn't depend on the session, so it
 * renders before the session loads. Otherwise the public header and footer. One tree for both, so
 * a page that switches (signing in on /new) keeps its state. `wide`: edge to edge, the page sets its own width.
 */
export const AppShell = ({ app = false, wide = false, desktop = false, bar, children }: AppShellProps) => {
  usePreferredLocale();
  const [pageBar, setPageBar] = useState<ReactNode>(null);
  const shown = pageBar ?? bar;

  return (
    <HeaderBarContext.Provider value={setPageBar}>
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      {app ? (
        // Phones: the page's own bar (e.g. back to the groups) or logo and badge. Wide screens: logo and the navigation.
        <AppHeader>
          <div className="contents lg:hidden">
            {shown ?? (
              <>
                <LogoLink href="/app" />
                <UserBadge />
              </>
            )}
          </div>
          <div className="hidden lg:contents">
            <LogoLink href="/app" />
            <DesktopNav />
          </div>
        </AppHeader>
      ) : shown ? (
        <AppHeader>{shown}</AppHeader>
      ) : (
        <Header />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <Main wide={wide} desktop={desktop}>
          {children}
        </Main>
        {!app && <Footer />}
      </div>
      {app && <AppNav />}
    </div>
    </HeaderBarContext.Provider>
  );
};
