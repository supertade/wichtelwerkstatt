import { buttonVariants } from '@/components/ui/button';
import type { CurrentUser } from '@/lib/client/session';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { localePath } from './public-pages';

const sections = [
  ['games', 'nav.games'],
  ['how-it-works', 'nav.how-it-works'],
  ['faq', 'nav.faq'],
] as const;

/** Public pages: the home page's sections on wide screens (design/wichtelpost-web), then into the app or sign in. */
export const MainNav = ({ user }: { user: CurrentUser | null }) => {
  const t = useTranslations('shell');
  const home = localePath('/', useLocale());

  return (
    <nav aria-label={t('main-navigation')} className="flex items-center gap-7 text-base font-black">
      {sections.map(([id, key]) => (
        <a key={id} href={`${home}#${id}`} className="hidden text-ink no-underline hover:text-primary lg:inline">
          {t(key)}
        </a>
      ))}
      <Link
        href={user ? '/app' : '/auth/sign-in'}
        prefetch={false}
        className={buttonVariants({ variant: 'green', size: 'sm', className: 'lg:h-[46px] lg:px-5 lg:text-base' })}
      >
        {user ? t('home') : t('sign-in')}
      </Link>
    </nav>
  );
};
