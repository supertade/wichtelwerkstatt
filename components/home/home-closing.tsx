import { WichtelHat } from '@/components/post-art';
import { buttonVariants } from '@/components/ui/button';
import { useTranslations } from 'next-intl';
import Link from 'next/link';

export const HomeClosing = () => {
  const t = useTranslations('home.closing');

  return (
    <div className="mx-auto w-full max-w-xl px-5 pb-10 lg:w-[calc(100%-64px)] lg:max-w-[1200px] lg:px-0 lg:pb-[88px]">
      <section
        aria-labelledby="closing-title"
        className="airmail rounded-[18px] border-(length:--border-width) border-outline p-2 shadow-lg lg:rounded-[22px] lg:p-3 lg:shadow-[8px_8px_0_var(--color-outline)] lg:[--airmail:14px]"
      >
        <div className="flex flex-col items-center gap-3.5 rounded-[11px] bg-surface px-5 py-6 text-center lg:flex-row lg:flex-wrap lg:gap-9 lg:rounded-xl lg:px-10 lg:py-11 lg:text-left">
          <WichtelHat className="size-[84px] lg:size-[140px] lg:flex-none lg:-rotate-6" />
          <div className="contents lg:flex lg:flex-[1_1_360px] lg:flex-col lg:gap-2.5">
            <h2 id="closing-title" className="text-[30px] leading-[1.05] lg:text-[44px] lg:leading-[1.02]">
              {t('title')}
            </h2>
            <p className="text-base leading-normal font-semibold text-muted lg:text-lg">{t('lead')}</p>
          </div>
          <Link
            href="/new"
            className={buttonVariants({
              size: 'lg',
              className:
                'h-14 self-stretch text-[17px] [--box-radius:14px] shadow-[4px_4px_0_var(--color-outline)] lg:h-[62px] lg:self-auto lg:px-[30px] lg:text-[19px] lg:shadow-[5px_5px_0_var(--color-outline)]',
            })}
          >
            {t('cta')}
          </Link>
        </div>
      </section>
    </div>
  );
};
