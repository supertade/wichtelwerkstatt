import { PostStar, WichtelHat } from '@/components/post-art';
import { buttonVariants } from '@/components/ui/button';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';

const claims = ['link', 'self', 'browser'] as const;

/** A drawn name as it arrives: the letter every member gets after the draw. Sample content. */
const LetterTeaser = () => {
  const t = useTranslations('home.hero.letter');
  return (
    <div
      aria-hidden="true"
      className="airmail mt-2.5 -rotate-[1.5deg] rounded-2xl border-(length:--border-width) border-outline p-2 shadow-lg"
    >
      <div className="relative min-h-[196px] rounded-[9px] bg-surface px-[18px] pt-[18px] pb-5">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-0.5 pt-1.5">
            <span className="text-xs font-extrabold tracking-[0.08em] text-muted uppercase">
              {t('from')}
            </span>
            <span className="text-sm font-bold text-muted">{t('alone')}</span>
          </div>
          <div className="stamp rotate-[4deg] p-[7px]">
            <div className="flex h-[72px] w-[62px] flex-col items-center justify-center gap-0.5 rounded-none border-2 border-outline bg-green">
              <WichtelHat className="size-[38px]" />
              <span className="text-[10px] font-black text-surface">
                {t('budget')}
              </span>
            </div>
          </div>
        </div>
        <div className="absolute top-[46px] left-[150px] grid size-[84px] -rotate-[16deg] place-items-center rounded-full border-(length:--border-width) border-red-dark/75">
          <div className="grid size-[70px] place-items-center rounded-full border-[1.5px] border-red-dark/75 text-center text-[10px] leading-[1.2] font-black tracking-[0.06em] text-red-dark/85 uppercase">
            {t('postmark')}
          </div>
        </div>
        <div className="mt-3.5 flex flex-col">
          <span className="font-hand text-2xl font-semibold text-muted">
            {t('you-give')}
          </span>
          <span className="border-b-2 border-tan-light pb-1 font-hand text-[52px] leading-none font-bold text-primary">
            {t('name')}
          </span>
        </div>
      </div>
    </div>
  );
};

/** The same letter for wide screens (design/wichtelpost-web): lined paper, a stamp, and a Wichtel peeking in. */
const WideLetterTeaser = () => {
  const t = useTranslations('home.hero.letter');
  return (
    <div aria-hidden="true" className="relative px-2.5 pt-[30px] pb-10">
      <WichtelHat
        hat="#1E6B4A"
        className="absolute -right-2.5 -bottom-[30px] z-[2] size-[150px] rotate-12"
      />
      <div className="airmail -rotate-2 rounded-[20px] [--airmail:14px] border-(length:--border-width) border-outline p-3 shadow-[8px_8px_0_var(--color-outline)]">
        <div className="lined relative min-h-[340px] rounded-[10px] px-7 pt-[26px] pb-[34px]">
          <div className="flex items-start justify-between">
            <div className="flex flex-col gap-1 pt-1">
              <span className="text-[13px] font-black tracking-[0.08em] text-muted uppercase">
                {t('from')}
              </span>
              <span className="text-[15px] font-extrabold text-muted">
                {t('alone')}
              </span>
            </div>
            <div className="stamp rotate-[5deg] p-2">
              <div className="flex h-[100px] w-[86px] flex-col items-center justify-center gap-1 rounded-none border-2 border-outline bg-primary">
                <WichtelHat hat="#1E6B4A" className="size-[52px]" />
                <span className="text-[11px] font-black text-surface uppercase">
                  {t('north-pole')}
                </span>
              </div>
            </div>
          </div>
          <div className="absolute top-[70px] left-[46%] grid size-[110px] -rotate-[16deg] place-items-center rounded-full border-3 border-red-dark/75">
            <div className="grid size-[92px] place-items-center rounded-full border-[1.5px] border-red-dark/75 px-2 text-center text-xs leading-[1.25] font-black tracking-[0.06em] text-red-dark/85 uppercase">
              {t('postmark')}
            </div>
          </div>
          <p className="mt-[34px] font-hand text-[32px] leading-10 font-semibold text-muted">
            {t('you-give')}
          </p>
          <p className="font-hand text-[84px] leading-[80px] font-bold text-primary">
            {t('name')}
          </p>
          <p className="font-hand text-[28px] leading-10 font-semibold">
            {t('line')}
          </p>
        </div>
      </div>
    </div>
  );
};

export const HomeHero = () => {
  const t = useTranslations('home.hero');

  return (
    <section
      aria-labelledby="home-title"
      className="mx-auto flex w-full max-w-xl flex-col gap-[18px] px-5 pt-10 pb-9 lg:grid lg:max-w-[1200px] lg:grid-cols-[repeat(auto-fit,minmax(340px,1fr))] lg:items-center lg:gap-16 lg:px-8 lg:pt-[88px] lg:pb-24"
    >
      <div className="contents lg:flex lg:flex-col lg:gap-6">
        <span className="-rotate-3 self-start bg-gold/85 px-3.5 py-1.5 text-sm font-extrabold tracking-[0.04em] uppercase lg:px-4 lg:py-[7px] lg:text-[15px] lg:font-black lg:tracking-[0.05em]">
          {t('eyebrow')}
        </span>
        <h1
          id="home-title"
          className="text-[54px] leading-[0.98] lg:text-[88px] lg:leading-[0.95]"
        >
          {t.rich('title', {
            red: (chunks) => <span className="text-primary">{chunks}</span>,
          })}
        </h1>
        <p className="text-lg leading-normal font-semibold lg:max-w-[520px] lg:text-[21px]">
          {t('lead')}
        </p>
        <div className="lg:hidden">
          <LetterTeaser />
        </div>
        <div className="mt-3.5 flex flex-col gap-3 lg:mt-2 lg:flex-row lg:flex-wrap lg:gap-4">
          <Link
            href="/new"
            className={buttonVariants({
              size: 'lg',
              className:
                'h-[58px] text-lg [--box-radius:14px] shadow-[4px_4px_0_var(--color-outline)] lg:h-[62px] lg:gap-2.5 lg:px-[30px] lg:text-[19px] lg:shadow-[5px_5px_0_var(--color-outline)]',
            })}
          >
            {t('cta')}
            <ArrowRight aria-hidden="true" strokeWidth={2.6} />
          </Link>
          <a
            href="#how-it-works"
            className={buttonVariants({
              size: 'lg',
              variant: 'neutral',
              className:
                'h-[58px] text-[17px] font-extrabold [--box-radius:14px] shadow-[4px_4px_0_var(--color-outline)] lg:h-[62px] lg:px-7 lg:text-lg lg:font-black lg:shadow-[5px_5px_0_var(--color-outline)]',
            })}
          >
            {t('how-it-works')}
          </a>
        </div>
        <ul
          aria-label={t('claims')}
          className="mt-1.5 flex flex-col gap-2 font-bold lg:mt-2 lg:flex-row lg:flex-wrap lg:gap-x-[26px] lg:gap-y-2.5 lg:text-[17px] lg:leading-[1.36] lg:font-extrabold"
        >
          {claims.map((key) => (
            <li key={key} className="flex items-center gap-2.5 lg:gap-2">
              <PostStar className="size-5 shrink-0" />
              <span className="lg:hidden">{t(`claim.${key}`)}</span>
              <span className="hidden lg:inline">{t(`claim-wide.${key}`)}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="hidden lg:block">
        <WideLetterTeaser />
      </div>
    </section>
  );
};
