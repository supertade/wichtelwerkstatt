import type { GroupData, GroupEdition } from '@/components/group/group-data';
import { useGiftDay } from '@/components/giftday/use-gift-day';
import { Card, CardContent, CardDescription, CardDivider, CardHeader } from '@/components/ui/card';
import { useTRPC } from '@/lib/client/trpc';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { GuessDialog } from './guess-dialog';
import { GuessScoreboard } from './guess-scoreboard';
import { GuessVerdict } from './guess-verdict';

const name = (chunks: ReactNode) => <strong className="font-heading break-words">{chunks}</strong>;

/**
 * Guess your Santa on the overview: my guesses only in the dialog; my answer once my Santa is out (my turn on
 * gift day, or the big reveal), and everyone's so far.
 */
export const GuessCard = ({ group, edition }: { group: GroupData; edition: GroupEdition }) => {
  const t = useTranslations('guess.card');
  const trpc = useTRPC();
  const input = { groupSlug: group.slug, editionNumber: edition.number };
  const mine = useQuery({ ...trpc.guess.get.queryOptions(input), refetchInterval: edition.status === 'giftday' ? 10_000 : false });
  const giftDay = useGiftDay(input, edition.status);

  if (!mine.data) return null;
  const { rows, result } = mine.data;
  const [{ santa: guess }] = rows;
  const open = rows.some((row) => row.open);
  const guessing = giftDay.data?.guessing;
  // Once the big reveal is out, its card is the scoreboard.
  const soFar = !giftDay.data?.reveal.revealed && guessing && guessing.results.length > 0 ? guessing : null;
  // Wide, with only the button to show: text left, button right (design/wichtelpost-web).
  const row = open && !result && !soFar;

  return (
    <Card className={cn('gap-3', row && 'lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-0 lg:gap-y-4')}>
      <CardHeader className={cn(row && 'lg:flex-[1_1_320px] lg:pr-3')}>
        <h2 className="text-2xl lg:text-[30px] lg:leading-[1.47]">{t('title')}</h2>
        {open && <CardDescription className="text-base leading-normal font-semibold lg:text-[17px] lg:leading-normal">{t('open')}</CardDescription>}
      </CardHeader>
      <CardContent className={cn('flex flex-col gap-4', row && 'lg:pl-3')}>
        {open && <GuessDialog input={input} mine={mine.data} />}
        {result ? (
          <div className="flex flex-col gap-2">
            <p className="text-lg">{t.rich('from', { santa: result.santa, name })}</p>
            {guess ? (
              <p className="flex flex-wrap items-center gap-2">
                <span>{t.rich('you-guessed', { guess: guess.name, name })}</span>
                <GuessVerdict right={result.right} />
              </p>
            ) : (
              <p className="text-muted">{t('no-guess')}</p>
            )}
          </div>
        ) : (
          !open && <p className="text-muted">{t('closed')}</p>
        )}
        {soFar && (
          <>
            <CardDivider />
            <h3 className="font-heading text-lg font-bold">{t('so-far')}</h3>
            <GuessScoreboard guessing={soFar} />
          </>
        )}
      </CardContent>
    </Card>
  );
};
