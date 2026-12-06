import { ProgressRow } from '@/components/ui/progress-row';
import { useTRPC } from '@/lib/client/trpc';
import { useQuery } from '@tanstack/react-query';
import { Heart, Send, ShoppingBag } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

/** Organizer: how many Santas have their gift; by post, how many posted it. */
export const StillShoppingRows = ({ groupSlug, editionNumber }: { groupSlug: string; editionNumber: number }) => {
  const t = useTranslations('group.stats');
  const format = useFormatter();
  const trpc = useTRPC();
  const shopping = useQuery(trpc.gift.stillShopping.queryOptions({ groupSlug, editionNumber }));

  if (!shopping.data) return null;
  const { santas, stillShopping, notPosted } = shopping.data;
  // Names only for an organizer outside the draw; one who plays sees counts (lib/gift-progress.ts).
  const still = (progress: { count: number; names?: string[] }, key: 'gifts-still' | 'posted-not-yet') =>
    progress.names ? t(key, { names: format.list(progress.names) }) : t(`${key}-count`, { count: progress.count });
  return (
    <>
      <ProgressRow
        icon={ShoppingBag}
        tone="mint"
        title={t('gifts')}
        value={`${santas - stillShopping.count}/${santas}`}
        detail={stillShopping.count > 0 ? still(stillShopping, 'gifts-still') : t('gifts-all')}
      />
      {notPosted && (
        <ProgressRow
          icon={Send}
          tone="yellow"
          title={t('posted')}
          value={`${santas - notPosted.count}/${santas}`}
          detail={notPosted.count > 0 ? still(notPosted, 'posted-not-yet') : t('posted-all')}
        />
      )}
    </>
  );
};

/** Organizer: who shows no wishes yet in this group, before and after the draw. */
export const EmptyWishlistsRow = ({ groupSlug, editionNumber }: { groupSlug: string; editionNumber: number }) => {
  const t = useTranslations('group.stats');
  const format = useFormatter();
  const trpc = useTRPC();
  const wishlists = useQuery(trpc.wish.empty.queryOptions({ groupSlug, editionNumber }));

  if (!wishlists.data) return null;
  const { people, empty } = wishlists.data;
  return (
    <ProgressRow
      icon={Heart}
      tone="coral"
      title={t('wishlists')}
      value={`${people - empty.length}/${people}`}
      detail={empty.length > 0 ? t('wishlists-empty', { names: format.list(empty) }) : t('wishlists-all')}
    />
  );
};
