import { PostStar } from '@/components/post-art';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import { HomeSection } from './home-section';

const steps = ['start', 'draw', 'wishlists', 'gift-day'] as const;

/** "Der Weg der Post": numbered stops joined by a dashed red line, the last one a star. */
export const HowItWorks = () => {
  const t = useTranslations('home.steps');

  return (
    <HomeSection id="how-it-works" aria-labelledby="how-it-works-title" className="scroll-mt-4 pt-9 lg:gap-10 lg:py-20">
      <h2 id="how-it-works-title" className="text-[34px] leading-[1.05] lg:text-[52px] lg:leading-none">
        {t('title')}
      </h2>
      <ol className="flex flex-col lg:grid lg:grid-cols-[repeat(auto-fit,minmax(220px,1fr))] lg:gap-8">
        {steps.map((key, index) => {
          const last = index === steps.length - 1;
          return (
            <li key={key} className="flex gap-4 lg:flex-col lg:gap-3.5">
              {/* Wide: the stops side by side, each with a dashed line under its circle (design/wichtelpost-web). */}
              <div aria-hidden="true" className="flex flex-col items-center lg:items-stretch lg:gap-3.5">
                {last ? (
                  <span className="grid size-11 place-items-center rounded-full border-(length:--border-width) border-outline bg-primary lg:size-16 lg:shadow-md">
                    <PostStar fill="#FFF8EC" className="size-[22px] lg:size-[30px]" />
                  </span>
                ) : (
                  <span className="grid size-11 place-items-center rounded-full border-(length:--border-width) border-outline bg-gold font-heading text-xl lg:size-16 lg:text-[28px] lg:shadow-md">
                    {index + 1}
                  </span>
                )}
                <span className={cn('my-1 flex-1 border-l-[3px] border-dashed border-primary lg:my-0 lg:flex-none lg:border-t-[3px] lg:border-l-0', last && 'hidden lg:block lg:border-transparent')} />
              </div>
              <div className={cn('pt-2 lg:flex lg:flex-col lg:gap-3.5 lg:p-0', !last && 'pb-6')}>
                <h3 className="mb-1 font-sans text-[19px] font-black lg:mb-0 lg:text-[22px] lg:leading-[30px]">{t(`${key}.title`)}</h3>
                <p className="text-base leading-normal font-semibold text-muted lg:text-[17px]">{t(`${key}.description`)}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </HomeSection>
  );
};
