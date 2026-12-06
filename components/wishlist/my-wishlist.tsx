import { LoadFailed } from '@/components/shell/load-failed';
import { Skeleton } from '@/components/ui/skeleton';
import { useTRPC } from '@/lib/client/trpc';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { AddWish } from './add-wish';
import { ArchivedWishes } from './archived-wishes';
import { useOwnWishes } from './use-own-wishes';
import { useWishMutations } from './use-wish-mutations';
import { WishGroupChips, WishGroupsPicker } from './wish-groups';
import { WishListEditor } from './wish-list-editor';

/** The "My wishlist" page body: add or import a wish, pick the groups that see it, edit, reorder, archive. */
export const MyWishlist = () => {
  const t = useTranslations('wishlist');
  const wishes = useOwnWishes();
  const groups = useQuery(useTRPC().account.groups.queryOptions());
  const { move, setShown } = useWishMutations();
  const shownIn = (wishId: string) => (groups.data ?? []).filter((group) => group.shownWishIds.includes(wishId)).map(({ slug }) => slug);

  return (
    <div className="flex flex-col gap-[26px]">
      <header className="flex flex-col gap-2.5">
        <h1 className="text-[44px] leading-none">{t('page-title')}</h1>
        <p className="text-base leading-normal font-bold text-muted">{t('intro')}</p>
      </header>
      {/* Keyed: the list comes in as new content, not as the skeleton's element moved down by the count. */}
      {wishes.isPending || wishes.signedOut ? (
        <div key="loading" data-page-loading aria-busy="true" aria-label={t('loading')} className="flex flex-col gap-4">
          <Skeleton className="h-40" />
          <Skeleton className="h-24" />
        </div>
      ) : wishes.isError ? (
        <LoadFailed message={t('errors.INTERNAL')} onRetry={() => void wishes.refetch()} />
      ) : (
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-4">
            <AddWish empty={wishes.data.length === 0} />
          {wishes.data.length > 0 && (
            <section aria-labelledby="wishes-title" className="flex flex-col gap-4">
              <div className="mt-4 flex items-baseline justify-between gap-3">
                <h2 id="wishes-title" className="text-[26px]">
                  {t('count-title', { count: wishes.data.length })}
                </h2>
                <span className="font-hand text-[22px] font-bold text-muted">{t('order-hint')}</span>
              </div>
              <WishListEditor
                wishes={wishes.data}
                onMove={(wishId, toIndex) => move.mutate({ wishId, toIndex })}
                status={(wish) => <WishGroupChips shownIn={shownIn(wish.id)} />}
                actions={(wish) => (
                  <WishGroupsPicker
                    wishTitle={wish.title}
                    shownIn={shownIn(wish.id)}
                    onChange={(groupSlug, shown) => setShown.mutate({ groupSlug, wishId: wish.id, shown })}
                  />
                )}
              />
            </section>
          )}
          </div>
          <ArchivedWishes />
        </div>
      )}
    </div>
  );
};
