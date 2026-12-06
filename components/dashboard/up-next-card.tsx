import { phaseOf } from '@/components/group/edition-phase';
import { PhaseStepper } from '@/components/group/phase-stepper';
import { WichtelLogo } from '@/components/wichtel-logo';
import { buttonVariants } from '@/components/ui/button';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { CountdownText, GiftDate } from './gift-day-label';
import type { DashboardGroup } from './group-card';

/** The group whose gift day comes first, as the big red card (design/wichtelpost, Meine Gruppen). */
export const UpNextCard = ({ group }: { group: DashboardGroup }) => {
  const t = useTranslations();
  const { edition } = group;
  const href = `/g/${group.slug}`;
  const giftDay = edition?.status === 'giftday';

  return (
    <div className="relative overflow-hidden rounded-3xl border-(length:--border-width) border-outline bg-primary text-white shadow-lg lg:rounded-[20px] lg:shadow-[6px_6px_0_var(--color-outline)]">
      <div className="relative px-[18px] pt-5 pb-[18px] lg:flex lg:flex-wrap lg:items-center lg:gap-6 lg:px-[30px] lg:pt-[30px] lg:pb-[26px]">
        <WichtelLogo hat="#1E6B4A" aria-hidden="true" className="absolute top-3 right-2 size-[92px] rotate-10 lg:static lg:order-2 lg:size-[140px] lg:shrink-0" />
        <div className="lg:flex lg:flex-[1_1_340px] lg:flex-col lg:gap-2.5">
        <span className="inline-block -rotate-2 bg-gold/95 px-2.5 py-1 text-[13px] font-black tracking-[0.04em] text-ink uppercase lg:self-start lg:px-3 lg:py-[5px] lg:text-sm">
          {group.name}
        </span>
        <h3 className="mt-3 max-w-60 text-4xl leading-none lg:mt-0 lg:max-w-none lg:text-[52px]">
          {giftDay ? t('dashboard.todo.giftDay.text') : (edition?.title ?? t('dashboard.no-edition'))}
        </h3>
        {edition && (
          <p className="mt-2.5 max-w-64 text-base font-bold lg:mt-0 lg:max-w-none lg:text-lg">
            {edition.giftDay ? (
              <CountdownText date={edition.giftDay} time={edition.giftTime} timeZone={edition.timeZone} variant="still" bigClassName="text-[30px] lg:text-4xl" />
            ) : (
              t('dashboard.gift-day.none')
            )}
            {edition.giftDay && !giftDay && (
              <>
                {' · '}
                <GiftDate date={edition.giftDay} time={edition.giftTime} dateStyle="medium" />
              </>
            )}
            {edition.giftTime && ` · ${edition.giftTime}`}
            {edition.place && ` · ${edition.place}`}
          </p>
        )}
        </div>
      </div>
      <div className="flex flex-col gap-3.5 border-t-(length:--border-width) border-outline bg-surface px-[18px] pt-4 pb-[18px] text-ink lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-8 lg:gap-y-6 lg:px-[30px] lg:pt-[22px] lg:pb-[26px]">
        {edition && <PhaseStepper phase={phaseOf(edition.status, edition.participantCount)} kind={edition.kind} className="lg:flex-[1_1_360px]" />}
        <div className="grid grid-cols-2 gap-2.5 lg:flex lg:flex-wrap lg:gap-3">
          {edition?.gifteeReady ? (
            <Link href={`${href}#giftee`} className={buttonVariants({ variant: 'neutral', className: 'px-2 text-[15px] lg:h-[52px] lg:px-5 lg:text-base' })}>
              {t('dashboard.see-giftee')}
            </Link>
          ) : (
            <span className="lg:hidden" />
          )}
          <Link
            href={giftDay ? `${href}/live` : href}
            className={buttonVariants({ variant: 'green', className: 'px-2 text-[15px] lg:h-[52px] lg:px-5 lg:text-base' })}
          >
            {giftDay ? t('dashboard.live') : t('dashboard.open-group')}
            <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
};
