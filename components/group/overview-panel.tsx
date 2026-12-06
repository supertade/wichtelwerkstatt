import { ForYouSection } from '@/components/between/for-you-section';
import { LeaveTipLink } from '@/components/between/new-tip-dialog';
import { AddToCalendar } from '@/components/calendar/add-to-calendar';
import { NextEditionCard } from '@/components/draw/next-edition-card';
import { DrawGapsNote } from '@/components/settings/redraw-section';
import { GiftArrivalCard } from '@/components/gift/gift-arrival-card';
import { EmptyWishlistsRow, StillShoppingRows } from '@/components/gift/still-shopping-stat';
import { Card, CardContent } from '@/components/ui/card';
import { GuessCard } from '@/components/guess/guess-card';
import { drawsNames, isBeforeDraw, isDrawn, isPosted, tipsOpen, wishesOn } from '@/lib/schema/edition';
import { AddressCard, MissingAddressesRow } from './address-card';
import { EditionDetails } from './edition-details';
import { EditionsList } from './editions-list';
import type { GroupData } from './group-data';
import { PendingRequests } from './pending-requests';
import { PhaseMainCard } from './phase-main-card';
import type { GroupTab } from './use-group-tab';

/**
 * The overview tab: notices only when there are any, the phase's main card, gift day and past
 * editions; by post, your address and whether your gift is on its way. Wide: a side column with gift day
 * and its details, then, for organizers, who's still shopping, has an empty wishlist, hasn't posted or has no address; phones:
 * that column after the rest. Wide (design/wichtelpost-web), the envelope heads the side column and the tip link
 * closes the main one; each is rendered for both layouts and the other copy hidden, so phones keep their order.
 */
export const OverviewPanel = ({ group, showTab }: { group: GroupData; showTab: (tab: GroupTab) => void }) => {
  const { edition, slug } = group;
  const current = !edition || edition.isCurrent;
  const manage = Boolean(group.organizer) && current;
  const input = edition && { groupSlug: slug, editionNumber: edition.number };
  const done = edition?.status === 'done';
  const nextEdition = manage && edition && !isBeforeDraw(edition) && <NextEditionCard group={group} edition={edition} />;
  const posted = edition && isPosted(edition);
  const addresses = posted && (edition.status === 'open' || edition.status === 'drawn');
  const participates = edition?.participantIds.includes(group.me.memberId);
  const shopping = manage && edition?.status === 'drawn' && drawsNames(edition);
  const missingAddresses = manage && input && addresses;
  const emptyWishlists = manage && input && wishesOn(edition) && (edition.status === 'open' || edition.status === 'drawn');
  const phaseMain = edition && <PhaseMainCard group={group} edition={edition} manage={manage} showTab={showTab} />;
  const envelopeAside = edition?.status === 'drawn' && drawsNames(edition);
  const tipLink = (className: string) =>
    input && current && participates && edition && tipsOpen(edition) && <LeaveTipLink input={input} className={className} />;

  return (
    <div className="flex flex-col gap-[22px] lg:flex-row lg:flex-wrap lg:items-start lg:gap-9">
      <div className="flex min-w-0 flex-col gap-[22px] lg:flex-[999_1_560px] lg:gap-8">
        {manage && <PendingRequests group={group} />}
        {manage && edition?.status === 'drawn' && <DrawGapsNote group={group} edition={edition} />}
        {input && <ForYouSection input={input} />}
        {envelopeAside ? <div className="lg:hidden">{phaseMain}</div> : phaseMain}
        {addresses && participates && <AddressCard groupSlug={slug} />}
        {input && posted && isDrawn(edition) && participates && <GiftArrivalCard {...input} />}
        {edition?.guessing && !isBeforeDraw(edition) && !done && <GuessCard group={group} edition={edition} />}
        {nextEdition}
        {edition && <EditionsList group={group} shownNumber={edition.number} />}
        {tipLink('hidden lg:block lg:text-[28px]')}
      </div>
      {edition && (
        <div className="flex min-w-0 flex-col gap-[22px] lg:flex-[1_1_340px] lg:gap-8">
          {envelopeAside && <div className="hidden lg:block">{phaseMain}</div>}
          <EditionDetails edition={edition}>
            {current && !done && <AddToCalendar groupSlug={slug} groupName={group.name} edition={edition} />}
          </EditionDetails>
          {(shopping || missingAddresses || emptyWishlists) && (
            <Card size="sm">
              <CardContent>
                <ul className="flex flex-col gap-4">
                  {shopping && <StillShoppingRows groupSlug={slug} editionNumber={edition.number} />}
                  {emptyWishlists && <EmptyWishlistsRow {...input} />}
                  {missingAddresses && <MissingAddressesRow {...input} />}
                </ul>
              </CardContent>
            </Card>
          )}
          {tipLink('lg:hidden')}
        </div>
      )}
    </div>
  );
};
