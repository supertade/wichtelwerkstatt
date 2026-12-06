import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { HomeSection } from './home-section';

const questions = ['account', 'apart', 'secret', 'cost'] as const;

// Native <details>: works before hydration and without JS.
export const HomeFaq = () => {
  const t = useTranslations('home.faq');

  return (
    <HomeSection id="faq" aria-labelledby="faq-title" className="scroll-mt-4 gap-3 pt-2 lg:gap-6 lg:pt-0 lg:pb-[88px]">
      <h2 id="faq-title" className="mb-1.5 text-[34px] leading-[1.05] lg:mb-0 lg:text-[52px] lg:leading-none">
        {t('title')}
      </h2>
      <div className="contents lg:grid lg:grid-cols-[repeat(auto-fit,minmax(340px,1fr))] lg:items-start lg:gap-[18px]">
        {questions.map((question) => (
          <details
            key={question}
            className="group rounded-[14px] border-(length:--border-width) border-outline bg-surface px-4 shadow-md lg:px-5 lg:shadow-[4px_4px_0_var(--color-outline)]"
          >
            <summary className="flex min-h-[58px] cursor-pointer list-none items-center justify-between gap-4 font-extrabold lg:min-h-16 lg:gap-1 lg:text-lg lg:font-black [&::-webkit-details-marker]:hidden">
              {t(`${question}.question`)}
              <Plus aria-hidden="true" className="size-[22px] shrink-0 transition-transform group-open:rotate-45" strokeWidth={2.6} />
            </summary>
            <p className="mb-4 text-[15px] leading-normal font-semibold text-muted lg:mb-[18px] lg:text-base">{t(`${question}.answer`)}</p>
          </details>
        ))}
      </div>
    </HomeSection>
  );
};
