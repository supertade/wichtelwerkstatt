import { PostStar, WichtelHat } from '@/components/post-art';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';

type LiveLetterProps = {
  /** Whose turn: the name in big red letters. */
  name: string;
  position: number;
  total: number;
  /** Under the name: the question, or whose Santa it was once shown. */
  footer: string;
};

/** Who's unwrapping now, as a letter with a stamp, on the phones following the presenter. */
export const LiveLetter = ({ name, position, total, footer }: LiveLetterProps) => {
  const t = useTranslations('giftday.live');
  const firstName = name.split(' ')[0] || name;

  return (
    <section aria-live="polite" className="relative mt-[18px] h-[300px]">
      <WichtelHat className="absolute top-40 -left-1.5 z-10 size-[120px] -rotate-12" />
      <div className="absolute top-1.5 right-1.5 left-6 flex h-[236px] rotate-2 flex-col rounded-[14px] border-(length:--border-width) border-outline bg-surface py-[18px] pr-[18px] pl-[22px] text-ink shadow-[6px_6px_0_var(--color-outline)]">
        <span className="text-xs font-black tracking-[0.08em] text-muted uppercase">{t('position', { position, total })}</span>
        {/* Out of the flow, so the name keeps its room below the label. */}
        <div className="absolute top-3.5 right-3.5">
          <div aria-hidden="true" className="stamp rotate-6 p-1.5 [--stamp-hole:var(--color-pine)]">
            <div className="grid h-[54px] w-[46px] place-items-center rounded-none border-2 border-outline bg-primary">
              <PostStar className="size-[26px]" />
            </div>
          </div>
        </div>
        <span className="mt-7 font-hand text-[28px] leading-tight font-semibold text-muted">{t('unwrapping')}</span>
        {/* The first name, as people call each other at the party; long ones get smaller to fit the letter. */}
        <p className={cn('truncate pb-1 font-heading leading-none text-primary', firstName.length > 7 ? 'text-[52px]' : 'text-[72px]')}>{firstName}</p>
        <span className="mt-auto truncate pl-[70px] font-hand text-[26px] font-bold">{footer}</span>
      </div>
    </section>
  );
};
