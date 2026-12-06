import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/router';
import type { SVGProps } from 'react';

// Icons drawn as in design/wichtelpost (stroke 2.2).
const icon = (d: React.ReactNode) =>
  function NavIcon(props: SVGProps<SVGSVGElement>) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" {...props}>
        {d}
      </svg>
    );
  };
const HomeIcon = icon(<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />);
const HeartIcon = icon(<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />);
const PersonIcon = icon(
  <>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </>,
);

// Group pages and starting a group live under Home.
export const navItems = [
  { href: '/app', key: 'home', icon: HomeIcon, match: ['/app', '/g/', '/new'] },
  { href: '/wishlist', key: 'my-wishlist', icon: HeartIcon, match: ['/wishlist'] },
  { href: '/account', key: 'account', icon: PersonIcon, match: ['/account'] },
] as const;

export const isActive = (match: readonly string[], pathname: string) =>
  match.some((prefix) => pathname === prefix || pathname.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`));

/** Signed-in navigation on phones: a cream bar stuck to the bottom; the current page is a tilted red tab. Wide screens have DesktopNav. */
export const AppNav = ({ className }: { className?: string }) => {
  const t = useTranslations('shell');
  const { pathname } = useRouter();

  return (
    <nav
      aria-label={t('main-navigation')}
      className={cn(
        'sticky bottom-0 z-30 border-t-(length:--border-width) border-outline bg-surface px-3.5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] lg:hidden',
        className,
      )}
    >
      <ul className="mx-auto grid max-w-xl grid-cols-3 gap-2">
        {navItems.map(({ href, key, icon: Icon, match }) => {
          const active = isActive(match, pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                prefetch={false}
                aria-current={pathname === href ? 'page' : active ? 'true' : undefined}
                className={cn(
                  'flex h-[60px] flex-col items-center justify-center gap-0.5 rounded-lg text-center text-[13px] leading-tight font-extrabold text-ink no-underline',
                  active ? 'border-(length:--border-width) border-outline bg-primary font-black text-white shadow-md -rotate-2' : 'hover:bg-page',
                )}
              >
                <Icon aria-hidden="true" className="size-[22px]" />
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
