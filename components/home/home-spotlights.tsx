import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import { HomeSection, HomeSectionTitle } from './home-section';

const wishes = ['one', 'two', 'three'] as const;

/** One wishlist for every group, as a handwritten note taped to the page. Sample content. */
export const HomeWishlist = () => {
  const t = useTranslations('home.wishlist');

  return (
    <HomeSection aria-labelledby="wishlist-title" className="pt-2 lg:gap-5 lg:p-0">
      <HomeSectionTitle id="wishlist-title" title={t('title')} lead={t('lead')} />
      <div className="relative mt-2 lg:mt-3.5">
        <span aria-hidden="true" className="absolute -top-3.5 left-1/2 z-10 h-7 w-[100px] -translate-x-1/2 -rotate-[4deg] bg-gold/80 lg:left-[40%] lg:h-[30px] lg:w-[120px] lg:translate-x-0" />
        <div className="lined relative rotate-[1.2deg] rounded-sm border-(length:--border-width) border-outline pt-6 pr-5 pb-5 pl-[52px] font-hand text-[26px] leading-[35px] font-semibold shadow-lg lg:rounded-md lg:pt-7 lg:pr-6 lg:pb-6 lg:pl-16 lg:text-[30px] lg:leading-10 lg:shadow-[6px_6px_0_var(--color-outline)]">
          <span aria-hidden="true" className="absolute inset-y-0 left-[38px] border-l-2 border-[#e58a93] lg:left-[46px]" />
          <p className="text-[30px] font-bold text-primary lg:text-[34px]">{t('dear')}</p>
          {wishes.map((key, index) => (
            <p key={key}>
              {index + 1}. {t(`wishes.${key}`)}
            </p>
          ))}
        </div>
      </div>
    </HomeSection>
  );
};

const bubble =
  'max-w-[300px] border-(length:--border-width) border-outline px-4 py-3 font-bold shadow-md lg:max-w-[360px] lg:px-[18px] lg:py-3.5 lg:text-lg lg:leading-[1.36] lg:shadow-[4px_4px_0_var(--color-outline)]';
const bubbleLabel = 'mb-0.5 block text-xs font-black tracking-[0.06em] uppercase';

/** Asking without giving yourself away: a question, its answer and a tip, as chat bubbles. Sample content. */
export const HomeQuestions = () => {
  const t = useTranslations('home.questions');

  return (
    <HomeSection aria-labelledby="questions-title" className="gap-4 pt-2 lg:gap-5 lg:p-0">
      <HomeSectionTitle id="questions-title" title={t('title')} />
      <p className="hidden text-lg leading-normal font-semibold text-muted lg:block">{t('lead')}</p>
      <div className="flex flex-col gap-3 lg:mt-3.5 lg:gap-4">
        <p className={cn(bubble, 'self-start rounded-[16px_16px_16px_4px] bg-surface lg:rounded-[18px_18px_18px_4px]')}>
          <span className={cn(bubbleLabel, 'text-muted')}>{t('santa')}</span>
          {t('question')}
        </p>
        <p className={cn(bubble, 'self-end rounded-[16px_16px_4px_16px] bg-green text-white lg:rounded-[18px_18px_4px_18px]')}>{t('answer')}</p>
        <p className={cn(bubble, 'self-start -rotate-1 rounded-[16px_16px_16px_4px] bg-gold lg:max-w-[380px] lg:rounded-[18px_18px_18px_4px]')}>
          <span className={bubbleLabel}>{t('tip-label')}</span>
          {t('tip')}
        </p>
      </div>
    </HomeSection>
  );
};

/** Wishlist and questions: one after the other on phones, side by side on wide screens (design/wichtelpost-web). */
export const HomeSpotlights = () => (
  <div className="lg:mx-auto lg:grid lg:w-full lg:max-w-[1200px] lg:grid-cols-[repeat(auto-fit,minmax(340px,1fr))] lg:items-start lg:gap-16 lg:px-8 lg:pb-[88px]">
    <HomeWishlist />
    <HomeQuestions />
  </div>
);
