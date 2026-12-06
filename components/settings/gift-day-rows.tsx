import { RevealSetting } from '@/components/giftday/reveal-settings';
import { UnwrapModeSetting } from '@/components/giftday/unwrap-mode-setting';
import { UnwrapPickSetting } from '@/components/giftday/unwrap-pick-setting';
import { useGiftDay } from '@/components/giftday/use-gift-day';
import type { GroupEdition } from '@/components/group/group-data';
import { GuessSetting } from '@/components/guess/guess-settings';

/** The unwrap mode comes with the gift day view, which `useGiftDay` loads from the draw on. */
export const GiftDayRows = ({ groupSlug, edition }: { groupSlug: string; edition: GroupEdition }) => {
  const giftDay = useGiftDay({ groupSlug, editionNumber: edition.number }, edition.status);
  const order = giftDay.data?.unwrapOrder;

  return (
    <>
      {giftDay.data && edition.status !== 'done' && (
        <UnwrapModeSetting
          groupSlug={groupSlug}
          editionNumber={edition.number}
          mode={giftDay.data.unwrapMode}
          inProgress={Boolean(order?.started && !order.finished)}
        />
      )}
      {giftDay.data && edition.status !== 'done' && edition.kind !== 'whiteElephant' && (
        <UnwrapPickSetting groupSlug={groupSlug} editionNumber={edition.number} pick={giftDay.data.unwrapPick} />
      )}
      <GuessSetting groupSlug={groupSlug} edition={edition} />
      <RevealSetting groupSlug={groupSlug} edition={edition} />
    </>
  );
};
