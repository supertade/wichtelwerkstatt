import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { LanguageSwitch } from './language-switch';
import { localePath } from './public-pages';

/** Also at the bottom of Account, since the app has no footer. `onDark`: gold links for the dark footer. */
export const SiteLinks = ({ onDark = false }: { onDark?: boolean }) => {
  const t = useTranslations('shell');
  const locale = useLocale();
  const link = onDark ? 'font-bold text-gold hover:text-surface' : 'font-bold';

  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2 lg:gap-x-6">
      <Link href={localePath('/privacy', locale)} prefetch={false} className={`inline-flex min-h-11 items-center ${link}`}>
        {t('privacy')}
      </Link>
      <a href="https://github.com/supertade/wichtelwerkstatt" className={`inline-flex min-h-11 items-center ${link}`}>
        {t('source-code')}
      </a>
    </div>
  );
};

export const Footer = () => (
  // Hidden while the page shows its loader at the top of main, so it comes in with the content
  // instead of being pushed down by it (layout shift). Loaders nested deeper are part of a page.
  <footer className="mt-auto bg-ink text-page [main:has(>[data-page-loading],>*>[data-page-loading])+&]:hidden">
    <div className="mx-auto flex max-w-xl flex-col gap-4 px-5 pt-6 pb-9 text-[15px] font-bold lg:max-w-[1200px] lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-5 lg:p-8 lg:text-base">
      <span className="hidden font-heading text-[22px] font-normal lg:block">Wichtelpost</span>
      {/* Phones: language first. Wide screens (design/wichtelpost-web): the links, then the language. */}
      <div className="flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-center lg:gap-6">
        <div className="lg:order-2">
          <LanguageSwitch onDark />
        </div>
        <SiteLinks onDark />
      </div>
    </div>
  </footer>
);
