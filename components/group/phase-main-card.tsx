import { DraftCard } from '@/components/draw/draft-card';
import { GetEveryoneInCard } from '@/components/draw/get-everyone-in-card';
import { EnvelopeCard } from '@/components/draw/envelope-card';
import { WaitingCard } from '@/components/draw/waiting-card';
import { AfterGiftDayMain } from '@/components/giftday/after-gift-day-main';
import { GiftDayMain } from '@/components/giftday/gift-day-main';
import { Confetti } from '@/components/giftday/presenter/confetti';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { IconCardTitle } from '@/components/ui/icon-card-title';
import { useTRPC } from '@/lib/client/trpc';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Gift } from 'lucide-react';
import * as m from 'motion/react-m';
import { useTranslations } from 'next-intl';
import { drawsNames } from '@/lib/schema/edition';
import type { GroupData, GroupEdition } from './group-data';
import { useDrawnNow } from './use-drawn-now';
import type { GroupTab } from './use-group-tab';

type PhaseMainCardProps = { group: GroupData; edition: GroupEdition; manage: boolean; showTab: (tab: GroupTab) => void };

/**
 * The envelope, only for someone with a letter: left out by the organizer, back after leaving, or a late joiner who
 * didn't fit gets the reason instead (the same query as the letter, so it's cached for the tab).
 */
const MyLetterCard = ({ groupSlug, edition, onOpen }: { groupSlug: string; edition: GroupEdition; onOpen: () => void }) => {
  const t = useTranslations('draw.reveal');
  const trpc = useTRPC();
  const mine = useQuery(trpc.draw.mine.queryOptions({ groupSlug, editionNumber: edition.number }));
  if (!mine.data || mine.data.giftee) return <EnvelopeCard onOpen={onOpen} />;
  return (
    <Card>
      <CardContent>
        <p className="font-bold">{t(mine.data.inEdition ? 'not-fitted' : 'not-in')}</p>
      </CardContent>
    </Card>
  );
};

/** The one thing that matters in this phase, first on the overview. */
export const PhaseMainCard = ({ group, edition, manage, showTab }: PhaseMainCardProps) => {
  const t = useTranslations('group.overview');
  const tLockIn = useTranslations('draw.lock-in');
  const { slug } = group;
  const drawnNow = useDrawnNow(edition.status);

  switch (edition.status) {
    case 'draft':
      return <DraftCard group={group} edition={edition} />;
    case 'open':
      return group.me.isOrganizer || !edition.participantIds.includes(group.me.memberId) ? (
        <GetEveryoneInCard group={group} edition={edition} />
      ) : (
        <WaitingCard group={group} edition={edition} showTab={showTab} />
      );
    case 'drawn':
      // Names drawn (or locked in) just now: confetti, and the card pops in where the draw card was.
      return (
        <m.div initial={drawnNow ? { opacity: 0, scale: 0.92 } : false} animate={{ opacity: 1, scale: 1 }}>
          {drawnNow && <Confetti />}
          {!drawsNames(edition) ? (
            <Card>
              <CardHeader>
                <IconCardTitle icon={Gift} tone="mint">
                  {tLockIn('locked-title')}
                </IconCardTitle>
                <CardDescription>{edition.kind === 'conspiracy' ? tLockIn('locked-body-conspiracy') : tLockIn('locked-body')}</CardDescription>
              </CardHeader>
              {group.me.hasBoards && (
                <CardContent>
                  <Button onClick={() => showTab('boards')}>
                    {t('to-boards')}
                    <ArrowRight aria-hidden="true" />
                  </Button>
                </CardContent>
              )}
            </Card>
          ) : (
            <MyLetterCard groupSlug={slug} edition={edition} onOpen={() => showTab('giftee')} />
          )}
        </m.div>
      );
    case 'giftday':
      return <GiftDayMain groupSlug={slug} edition={edition} manage={manage} />;
    case 'done':
      return <AfterGiftDayMain groupSlug={slug} edition={edition} manage={manage} />;
  }
};
