import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { GiftDate } from '@/components/dashboard/gift-day-label';
import { formatBudget } from '@/lib/format-budget';
import { cn } from '@/lib/utils';
import { useNow } from '@/lib/client/use-now';
import { clock, countdownTo, daysBetween, formatLocalDate, todayIn } from '@/lib/local-date';
import { drawsNames, isBeforeDraw } from '@/lib/schema/edition';
import { Check, Gift, Heart, Mailbox, Pencil, Shuffle, Video, Wallet, type LucideIcon } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { GroupEdition } from './group-data';

const Fact = ({ icon: Icon, children, className }: { icon: LucideIcon; children: ReactNode; className?: string }) => (
  <li className="flex items-start gap-3">
    <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" strokeWidth={2.4} />
    <span className={className}>{children}</span>
  </li>
);

/** The round red postmark with the gift day's weekday, date and time (design/wichtelpost). */
const Postmark = ({ date, time }: { date: string; time?: string }) => {
  const t = useTranslations('group.summary');
  const locale = useLocale();
  const weekday = formatLocalDate(date, locale, { weekday: 'short' }).replace('.', '');
  const day = formatLocalDate(date, locale, { day: '2-digit', month: '2-digit' });
  return (
    <div aria-hidden="true" className="absolute top-3.5 right-3.5 flex size-[86px] rotate-14 lg:top-4 lg:right-4 lg:size-[90px] items-center justify-center rounded-full border-(length:--border-width) border-red-dark/80">
      <div className="flex size-[72px] lg:size-[76px] flex-col items-center justify-center rounded-full border-[1.5px] border-red-dark/80 text-center text-[11px] leading-[1.15] font-black text-red-dark uppercase">
        {weekday}
        <span className="text-xl">{day}</span>
        {time && t('oclock', { time: time.replace(/:00$/, '') })}
      </div>
    </div>
  );
};

/**
 * Gift day as a card with a postmark (design/wichtelpost): the countdown in handwriting, the day and place, then the
 * draw, deadlines, exchange mode, budget and notes as icon rows. `children`: actions under gift day.
 */
export const EditionDetails = ({ edition, children }: { edition: GroupEdition; children?: ReactNode }) => {
  const t = useTranslations('group.summary');
  const format = useFormatter();
  const locale = useLocale();
  const { giftDay, budget, timeZone } = edition;
  const localDate = (date: string) => formatLocalDate(date, locale, { day: 'numeric', month: 'long' });
  const draw = !drawsNames(edition)
    ? null
    : !isBeforeDraw(edition)
      ? edition.drawnAt
        ? t('drawn-on', { date: format.dateTime(edition.drawnAt, { day: 'numeric', month: 'long', timeZone }) })
        : t('drawn')
      : edition.drawAt && t('draw-on', { date: format.dateTime(edition.drawAt, { dateStyle: 'full', timeZone }) });
  const posted = edition.exchangeMode !== 'inPerson';
  const days = giftDay && daysBetween(todayIn(timeZone), giftDay.date);
  const now = useNow(Boolean(giftDay?.time) && (days === 0 || days === 1));
  const when = giftDay && days !== undefined && days >= 0 ? countdownTo(giftDay.date, giftDay.time, timeZone, now) : undefined;
  const relative = when
    ? when.unit === 'second'
      ? clock(when.value)
      : when.unit === 'day' && when.value === 0
        ? t('today')
        : new Intl.RelativeTimeFormat(locale, { numeric: 'always' }).format(when.value, when.unit)
    : undefined;

  // Without a countdown the date sits level with the postmark: keep clear of it.
  const clearPostmark = !relative;

  return (
    <Card className="relative gap-3.5 lg:py-[26px] lg:data-[size=default]:[--card-spacing:24px]">
      {giftDay && <Postmark date={giftDay.date} time={giftDay.time} />}
      <CardHeader className="lg:gap-0">
        <h2 className="text-2xl lg:text-[28px] lg:leading-[40px]">{t('gift-day')}</h2>
      </CardHeader>
      <CardContent className="flex flex-col gap-3.5">
        {giftDay ? (
          <div className={cn('flex flex-col', clearPostmark && 'pr-24')}>
            {relative && <span className="font-hand text-[44px] leading-none text-primary lg:text-5xl">{relative}</span>}
            <span className="text-base font-extrabold">
              <GiftDate date={giftDay.date} time={giftDay.time} />
              {giftDay.place && ` · ${giftDay.place}`}
            </span>
            {giftDay.callUrl && (
              <a href={giftDay.callUrl} target="_blank" rel="noopener noreferrer nofollow ugc" className="mt-1 flex items-center gap-2 font-bold break-all">
                <Video aria-hidden="true" className="size-4 shrink-0" />
                {giftDay.callUrl}
              </a>
            )}
          </div>
        ) : (
          <p className="font-hand text-2xl text-muted">{t('no-gift-day')}</p>
        )}
        {children}
        <ul className="mt-1 flex flex-col gap-3 border-t-2 border-dashed border-tan pt-3.5 text-base font-bold lg:leading-[1.36]">
          {draw && (
            <Fact icon={isBeforeDraw(edition) ? Shuffle : Check}>
              {draw}
            </Fact>
          )}
          {edition.wishlistBy && <Fact icon={Heart}>{t('wishlist-by', { date: localDate(edition.wishlistBy) })}</Fact>}
          {posted && <Fact icon={Gift}>{t('online')}</Fact>}
          {posted && edition.postBy && <Fact icon={Mailbox}>{t('post-by', { date: localDate(edition.postBy) })}</Fact>}
          <Fact icon={Wallet}>{budget ? t('budget', { budget: formatBudget(budget, locale) }) : t('no-budget')}</Fact>
          {edition.notes && (
            <Fact icon={Pencil} className="break-words whitespace-pre-line">
              {edition.notes}
            </Fact>
          )}
        </ul>
      </CardContent>
    </Card>
  );
};
