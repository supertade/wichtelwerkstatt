import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { isActive, navItems } from './app-nav';
import { UserBadge } from './user-badge';

/** Signed-in navigation on wide screens, top right (design/wichtelpost-web): Gruppen, Wunschzettel, then the account badge. */
export const DesktopNav = () => {
  const t = useTranslations('shell');
  const { pathname } = useRouter();

  return (
    <nav aria-label={t('main-navigation')} className="flex flex-wrap items-center gap-2.5 text-base font-black">
      {navItems
        .filter(({ key }) => key !== 'account')
        .map(({ href, key, icon: Icon, match }) => {
          const active = isActive(match, pathname);
          return (
            <Link
              key={href}
              href={href}
              prefetch={false}
              aria-current={pathname === href ? 'page' : active ? 'true' : undefined}
              className={cn(
                'inline-flex h-[46px] items-center gap-2 rounded-lg text-ink no-underline',
                active ? '-rotate-2 border-(length:--border-width) border-outline bg-primary px-[18px] text-white shadow-md' : 'px-4 hover:bg-page'
              )}
            >
              <Icon aria-hidden="true" className="size-5" />
              {t(key)}
            </Link>
          );
        })}
      <UserBadge className="ml-2 size-[46px] text-base" />
    </nav>
  );
};
