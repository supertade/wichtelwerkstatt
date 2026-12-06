import { LoadFailed } from '@/components/shell/load-failed';
import { WichtelLogo } from '@/components/wichtel-logo';
import { ownerName } from '@/lib/genitive';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useTRPC } from '@/lib/client/trpc';
import { useQuery } from '@tanstack/react-query';
import { useGifteeRevealed } from '@/components/draw/use-giftee-revealed';
import { useLocale, useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { PackageCheck } from 'lucide-react';
import { ClaimButton } from './claim-button';
import { isInBudget } from './format-price';
import { WishCard } from './wish-card';
import { GifteeTips } from '@/components/between/giftee-tips';
import { LeaveTipLink } from '@/components/between/new-tip-dialog';
import { SantaQuestions } from '@/components/between/santa-questions';

interface GifteeWishlistProps {
  groupSlug: string;
  editionNumber: number;
}

/** "Your giftee's wishlist" with Dibs!, then tips from others (and a way to leave one) and your questions. Renders nothing before the draw or when you're not in it. */
export const GifteeWishlist = ({ groupSlug, editionNumber }: GifteeWishlistProps) => {
  const t = useTranslations('wishlist.giftee');
  const tWishlist = useTranslations('wishlist');
  const locale = useLocale();
  const trpc = useTRPC();
  const list = useQuery(trpc.claim.gifteeWishlist.queryOptions({ groupSlug, editionNumber }));
  // What I marked as bought; the same query as the "I've bought the gift" button.
  const gift = useQuery({ ...trpc.gift.mine.queryOptions({ groupSlug, editionNumber }), enabled: Boolean(list.data?.canClaim) });
  const bought = new Set(gift.data?.marked ? gift.data.wishIds : []);
  const [revealed] = useGifteeRevealed(groupSlug, editionNumber);

  if (list.isPending) return <Skeleton className="h-40" />;
  if (list.isError) return <LoadFailed message={tWishlist('errors.INTERNAL')} onRetry={() => void list.refetch()} />;
  // Names the giftee: stays hidden until the reveal card is tapped.
  if (!list.data || !revealed) return null;
  const { giftee, budget, canClaim, saved, wishes } = list.data;

  return (
    <Card className="gap-4 lg:py-6 lg:data-[size=default]:[--card-spacing:22px]">
      <CardHeader className="lg:gap-0">
        <h2 className="text-2xl lg:text-[26px] lg:leading-[1.47]">{t('title-owner', { owner: ownerName(giftee.name, locale) })}</h2>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {wishes.length === 0 ? (
          <div className="flex items-center gap-3.5 rounded-lg border-(length:--border-width) border-dashed border-line p-4">
            <WichtelLogo hat="#1E6B4A" aria-hidden="true" className="size-12 shrink-0" />
            <p className="text-[15px] leading-[1.45] font-bold text-muted">{saved ? t('empty', { name: giftee.name.split(' ')[0] }) : t('not-saved')}</p>
          </div>
        ) : (
          <ul className="flex flex-col divide-y-2 divide-dashed divide-tan">
            {wishes.map((wish) => (
              <li key={wish.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <WishCard
                  wish={wish}
                  className="min-w-0 flex-1 bg-transparent shadow-none data-[size=sm]:border-0 data-[size=sm]:[--card-spacing:0]"
                  inBudget={isInBudget(wish.price, budget)}
                  status={
                    (wish.archived || bought.has(wish.id)) && (
                      <>
                        {wish.archived && <Badge>{t('gone')}</Badge>}
                        {bought.has(wish.id) && (
                          <Badge variant="mint">
                            <PackageCheck aria-hidden="true" />
                            {t('bought')}
                          </Badge>
                        )}
                      </>
                    )
                  }
                />
                <div className="flex max-w-[45%] shrink-0 justify-end text-right">
                  <ClaimButton input={{ groupSlug, editionNumber, wishId: wish.id }} title={wish.title} claim={wish.claim} canClaim={canClaim} />
                </div>
              </li>
            ))}
          </ul>
        )}
        <GifteeTips input={{ groupSlug, editionNumber }} />
        {/* Wide, the overview has the tip link and the questions get a card of their own (components/group/giftee-panel.tsx). */}
        <LeaveTipLink input={{ groupSlug, editionNumber }} className="lg:hidden" />
        <SantaQuestions input={{ groupSlug, editionNumber }} className="lg:hidden" />
      </CardContent>
    </Card>
  );
};
