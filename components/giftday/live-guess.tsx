import type { EditionInput } from '@/components/between/edition-input';
import { useGuessError } from '@/components/guess/use-guess-error';
import { Button } from '@/components/ui/button';
import { useTRPC, type RouterOutputs } from '@/lib/client/trpc';
import { cn } from '@/lib/utils';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

type GuessResult = NonNullable<RouterOutputs['giftday']['get']['guessing']>['results'][number];

const name = (chunks: ReactNode) => <strong>{chunks}</strong>;

/** How many guessed each name for a giftee, most first, once their Santa is out. `large` for the presenter. */
export const GuessTally = ({ tally, large = false }: { tally: GuessResult['tally']; large?: boolean }) => {
  const t = useTranslations('guess.live');

  return (
    <section className={cn('flex flex-col gap-2', large && 'items-center')}>
      <h2 className={cn('font-heading font-bold', large ? 'text-2xl sm:text-4xl' : 'text-lg')}>{t('tally')}</h2>
      {tally.length === 0 ? (
        <p className={cn('text-muted', large && 'text-xl sm:text-3xl')}>{t('no-guesses')}</p>
      ) : (
        <ol aria-label={t('tally')} className={cn('flex flex-wrap gap-2', large && 'justify-center gap-4')}>
          {tally.map((entry) => (
            <li
              key={entry.memberId}
              className={cn(
                'flex items-center gap-2 bg-surface px-3 py-1 text-ink bordered',
                large && 'px-5 py-2 text-xl shadow-sm sm:text-3xl dark:border-control'
              )}
            >
              <span className="font-semibold break-words">{entry.name}</span>
              <span className="text-muted">{t('guesses', { count: entry.count })}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};

type LiveGuessProps = { input: EditionInput; current: { memberId: string; name: string }; result: GuessResult | undefined };

/**
 * On everyone's phone at a turn, on /live: my guess for who the gift is from, a tap sets or changes it, until
 * the Santa is shown; then the tally and my guess. Nothing for their Santa, who has no row for their own giftee.
 */
export const LiveGuess = ({ input, current, result }: LiveGuessProps) => {
  const t = useTranslations('guess');
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const onError = useGuessError();
  const mine = useQuery(trpc.guess.get.queryOptions(input));
  const set = useMutation(
    trpc.guess.set.mutationOptions({ onError, onSettled: () => queryClient.invalidateQueries(trpc.guess.get.pathFilter()) })
  );
  const row = mine.data?.rows.find((r) => r.memberId === current.memberId);

  if (!row) return null;
  return (
    <>
      <div aria-live="polite" className="flex flex-col gap-2 empty:hidden">
        {result && <GuessTally tally={result.tally} />}
        {result && row.santa && <p>{t.rich('card.you-guessed', { guess: row.santa.name, name })}</p>}
      </div>
      {!result && row.open && (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 font-heading text-[22px]">{t('live.ask')}</legend>
          <div className="grid grid-cols-2 gap-2.5">
            {mine.data!.people
              .filter((person) => person.memberId !== current.memberId)
              .map((person) => {
                const picked = row.santa?.memberId === person.memberId;
                return (
                  <Button
                    key={person.memberId}
                    variant={picked ? 'gold' : 'neutral'}
                    aria-pressed={picked}
                    className={cn('h-[54px] min-w-0', picked ? '-rotate-2 shadow-[4px_4px_0_var(--color-outline)]' : 'shadow-sm')}
                    onClick={() => !set.isPending && set.mutate({ ...input, rows: [{ gifteeMemberId: current.memberId, santaMemberId: person.memberId }] })}
                  >
                    <span className="truncate">{person.name}</span>
                  </Button>
                );
              })}
          </div>
          <p className="text-[15px] leading-[1.45] font-bold text-green-muted">
            {row.santa ? t('live.picked', { guess: row.santa.name, name: current.name }) : t('live.hint')}
          </p>
        </fieldset>
      )}
    </>
  );
};
