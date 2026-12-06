import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent } from '@/components/ui/card';
import { LoadFailed } from '@/components/shell/load-failed';
import { Skeleton } from '@/components/ui/skeleton';
import { formatBudget } from '@/lib/format-budget';
import { formatLocalDate } from '@/lib/local-date';
import type { Price } from '@/lib/schema/common';
import { useTRPC } from '@/lib/client/trpc';
import { useMutation, useQuery } from '@tanstack/react-query';
import { EyeOff } from 'lucide-react';
import * as m from 'motion/react-m';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';
import { EnvelopeCard } from './envelope-card';
import { useGifteeRevealed } from './use-giftee-revealed';

type RevealCardProps = {
  groupSlug: string;
  editionNumber: number;
  timeZone: string;
  budget?: Price;
  giftDay?: string;
  place?: string;
  drawnAt?: Date;
  children?: ReactNode;
};

/** The green "drawn at the North Pole" postmark on the letter. */
const Postmark = ({ date }: { date?: Date }) => {
  const t = useTranslations('draw.reveal');
  const format = useFormatter();
  return (
    <div aria-hidden="true" className="absolute top-[58px] right-3 flex size-20 -rotate-14 items-center justify-center rounded-full border-(length:--border-width) border-green/85 lg:top-[90px] lg:right-10 lg:size-[120px] lg:border-3">
      <div className="flex size-[66px] flex-col items-center justify-center rounded-full border-[1.5px] border-green/85 text-center text-[10px] leading-[1.2] font-black text-green uppercase lg:size-[100px] lg:text-[13px] lg:leading-[1.25]">
        {t('postmark')}
        {date && <span>{format.dateTime(date, { day: '2-digit', month: '2-digit' })}</span>}
        {t('north-pole')}
      </div>
    </div>
  );
};

/**
 * "You're buying for …" as a letter (design/wichtelpost): a closed envelope until tapped, so it isn't read over a
 * shoulder, then airmail paper with the name in handwriting. Only my own giftee. `children`: actions under the name.
 */
export const RevealCard = ({ groupSlug, editionNumber, timeZone, budget, giftDay, place, drawnAt, children }: RevealCardProps) => {
  const t = useTranslations('draw.reveal');
  const format = useFormatter();
  const locale = useLocale();
  const trpc = useTRPC();
  const mine = useQuery(trpc.draw.mine.queryOptions({ groupSlug, editionNumber }));
  const seenChange = useMutation(trpc.draw.seenChange.mutationOptions());
  const [shown, setShown] = useGifteeRevealed(groupSlug, editionNumber);
  // Opening swaps the envelope for the letter's close button and back: keep keyboard focus on whichever is there.
  const toggleArea = useRef<HTMLDivElement>(null);
  const toggled = useRef(false);
  useEffect(() => {
    if (toggled.current) toggleArea.current?.querySelector('button')?.focus();
  }, [shown]);
  const toggle = (next: boolean) => {
    toggled.current = true;
    setShown(next);
  };

  if (mine.isPending) return <Skeleton className="h-56" />;
  if (mine.isError) return <LoadFailed message={t('load-failed')} onRetry={() => void mine.refetch()} />;
  if (!mine.data) return null;
  const { inEdition, giftee, changedAt, redrawn } = mine.data;
  if (!giftee) {
    return (
      <Card>
        <CardContent>
          <p className="font-bold">{t(inEdition ? 'not-fitted' : 'not-in')}</p>
        </CardContent>
      </Card>
    );
  }

  const reveal = () => {
    toggle(true);
    if (changedAt) seenChange.mutate({ groupSlug, editionNumber });
  };
  const line = t('letter-line', {
    budget: budget ? formatBudget(budget, locale) : 'none',
    day: giftDay ? formatLocalDate(giftDay, locale, { day: 'numeric', month: 'long' }) : 'none',
    place: place ?? 'none',
  });

  return (
    <div ref={toggleArea} className="flex flex-col gap-4">
      {changedAt && (
        <Alert>
          <AlertDescription>{t(redrawn ? 'changed-redrawn' : 'changed', { date: format.dateTime(changedAt, { dateStyle: 'long', timeZone }) })}</AlertDescription>
        </Alert>
      )}
      {shown ? (
        <m.section
          initial={toggled.current ? { opacity: 0, scale: 0.94, rotate: -3 } : false}
          animate={{ opacity: 1, scale: 1, rotate: -1 }}
          className="airmail -rotate-1 rounded-2xl border-(length:--border-width) border-outline p-2 shadow-lg lg:rounded-[20px] lg:p-3 lg:shadow-[8px_8px_0_var(--color-outline)] lg:[--airmail:14px]"
        >
          <div className="lined relative rounded-[9px] px-[18px] pt-[18px] pb-5 lg:rounded-[10px] lg:px-8 lg:pt-[26px] lg:pb-[30px]">
            <div className="flex items-start justify-between">
              <span className="pt-1 text-xs font-black tracking-[0.08em] text-muted uppercase lg:pt-1.5 lg:text-[13px]">
                {t('letter-label', { number: String(editionNumber).padStart(2, '0') })}
              </span>
              <button
                type="button"
                aria-label={t('hide')}
                title={t('hide')}
                onClick={() => toggle(false)}
                className="-mt-1.5 -mr-1.5 flex size-11 items-center justify-center gap-2 rounded-lg border-(length:--border-width) border-outline bg-surface text-sm font-black text-ink lg:m-0 lg:w-auto lg:px-3.5"
              >
                <EyeOff aria-hidden="true" className="size-5" />
                <span aria-hidden="true" className="hidden lg:inline">
                  {t('hide-short')}
                </span>
              </button>
            </div>
            <Postmark date={drawnAt} />
            <p className="mt-2.5 font-hand text-[28px] leading-[35px] font-semibold text-muted lg:mt-[18px] lg:text-[34px] lg:leading-10">{t('ho-ho')}</p>
            <h2 className="pr-16 font-hand text-[64px] leading-[70px] font-bold break-words text-primary lg:pr-40 lg:text-[104px] lg:leading-[120px]">{giftee.name}</h2>
            {line && <p className="font-hand text-[26px] leading-[35px] font-semibold lg:text-[30px] lg:leading-10">{line}</p>}
            {children}
          </div>
        </m.section>
      ) : (
        <EnvelopeCard onOpen={reveal} letter />
      )}
      <p aria-live="polite" className="sr-only">
        {shown ? `${t('buying-for')} ${giftee.name}` : ''}
      </p>
    </div>
  );
};
