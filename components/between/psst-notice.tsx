import { buttonVariants } from '@/components/ui/button';
import type { NudgeKind } from '@/lib/schema/nudge';
import { useTranslations } from 'next-intl';
import Link from 'next/link';

/** "Psst! Your Santa would love some ideas" as a gold note (design/wichtelpost); never who sent it. */
export const PsstNotice = ({ kind, forName }: { kind: NudgeKind; forName: string | null }) => {
  const t = useTranslations('between');
  const text = forName === null ? t(`for-you.psst-${kind}`) : t(`for-you.psst-${kind}-for`, { name: forName });

  return (
    <article role="status" className="relative mt-3 flex -rotate-1 flex-col gap-2.5 rounded-2xl border-(length:--border-width) border-outline bg-gold px-[18px] pt-5 pb-[18px] shadow-lg lg:mt-0 lg:-rotate-[0.6deg] lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-6 lg:gap-y-4 lg:px-[26px] lg:pt-[26px] lg:pb-[22px] lg:shadow-[6px_6px_0_var(--color-outline)]">
      <span className="absolute -top-3.5 left-[18px] rounded-full border-(length:--border-width) border-outline bg-primary px-3 py-0.5 text-[13px] font-black tracking-[0.06em] text-white uppercase lg:-top-[15px] lg:left-[22px] lg:px-3.5 lg:py-[3px] lg:text-sm">
        {t('psst.title')}
      </span>
      <p className="text-base leading-[1.45] font-extrabold lg:flex-[1_1_320px] lg:text-[19px]">{text}</p>
      {forName === null && (
        <Link href="/wishlist" className={buttonVariants({ variant: 'neutral', className: 'h-[46px] self-start text-[15px] lg:h-[50px] lg:self-auto lg:px-5 lg:text-base' })}>
          {t('for-you.edit-wishlist')}
        </Link>
      )}
    </article>
  );
};
