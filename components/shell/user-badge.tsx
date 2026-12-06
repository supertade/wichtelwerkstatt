import { useCurrentUser } from '@/lib/client/session';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import Link from 'next/link';

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');

/** Top right on app pages: the account's initials in a gold circle, linking to Account. */
export const UserBadge = ({ className }: { className?: string }) => {
  const t = useTranslations('shell');
  const user = useCurrentUser();
  return (
    <Link
      href="/account"
      prefetch={false}
      aria-label={t('account')}
      className={cn(
        'flex size-11 items-center justify-center rounded-full border-(length:--border-width) border-outline bg-gold text-[15px] font-black text-ink no-underline',
        className
      )}
    >
      {user ? initialsOf(user.name) : null}
    </Link>
  );
};
