import { PsstButton } from '@/components/between/psst-button';
import { AskQuestionButton, SantaQuestionsCard } from '@/components/between/santa-questions';
import { RevealCard } from '@/components/draw/reveal-card';
import { useGifteeRevealed } from '@/components/draw/use-giftee-revealed';
import { GotGiftAction } from '@/components/gift/got-gift-action';
import { GifteeWishlist } from '@/components/wishlist/giftee-wishlist';
import { GifteeAddress } from './address-card';
import type { GroupEdition } from './group-data';
import { cn } from '@/lib/utils';

/**
 * The "My letter" tab (61, design/wichtelpost): the envelope, opened the letter with the giftee and what you can do
 * ("I've got my gift", ask a question, Psst!) and where to post it; then their wishlist with Dibs!, tips and
 * your questions. Wide (design/wichtelpost-web): the letter left; wishlist and questions as cards on the right, shown
 * only once the letter is open, as they name the giftee.
 */
export const GifteePanel = ({ groupSlug, edition }: { groupSlug: string; edition: GroupEdition }) => {
  const input = { groupSlug, editionNumber: edition.number };
  const [revealed] = useGifteeRevealed(groupSlug, edition.number);

  return (
    <div className="flex flex-col gap-[26px] pt-0.5 lg:flex-row lg:flex-wrap lg:items-start lg:gap-12 lg:pt-0">
      <div className="min-w-0 lg:flex-[999_1_560px]">
        <RevealCard
          {...input}
          timeZone={edition.timeZone}
          budget={edition.budget}
          giftDay={edition.giftDay?.date}
          place={edition.giftDay?.place}
          drawnAt={edition.drawnAt}
        >
          {revealed && (
            <div className="mt-[18px] flex flex-col gap-2.5 lg:mt-[26px] lg:flex-row lg:flex-wrap lg:gap-3.5">
              <GotGiftAction {...input} />
              <div className="grid grid-cols-2 gap-2.5 lg:contents">
                <AskQuestionButton input={input} />
                <PsstButton input={input} />
              </div>
            </div>
          )}
          {revealed && edition.exchangeMode !== 'inPerson' && <GifteeAddress {...input} />}
        </RevealCard>
      </div>
      {/* Closed, the side column stays empty so the envelope keeps the letter's width. */}
      <div className={cn('flex min-w-0 flex-col gap-[26px] lg:flex-[1_1_360px] lg:gap-6', !revealed && 'hidden lg:block')}>
        {revealed && (
          <>
            <GifteeWishlist {...input} />
            <SantaQuestionsCard input={input} className="hidden lg:flex" />
          </>
        )}
      </div>
    </div>
  );
};
