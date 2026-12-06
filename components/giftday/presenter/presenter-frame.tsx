import { usePreferredLocale } from '@/components/shell/use-preferred-locale';
import { buttonVariants } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';

type PresenterFrameProps = {
  groupSlug: string;
  heading?: string;
  /** A line under the heading, e.g. "Live · 11 Leute". */
  status?: ReactNode;
  settings?: ReactNode;
  closeLabel?: string;
  /** The phone view (design/wichtelpost "Bescherung live"): a night sky with a string of lights. */
  night?: boolean;
  children: ReactNode;
};

const lights = [
  [22, 20, '#F2B632'],
  [66, 26, '#D7263D'],
  [112, 14, '#FFF8EC'],
  [160, 20, '#F2B632'],
  [208, 16, '#D7263D'],
  [256, 20, '#FFF8EC'],
  [304, 16, '#F2B632'],
  [352, 18, '#D7263D'],
] as const;

const Lights = () => (
  <svg viewBox="0 0 390 46" preserveAspectRatio="xMidYMin slice" aria-hidden="true" className="block h-[46px] w-full">
    <path d="M-10 6 Q 40 34 97 14 T 195 14 T 293 14 T 400 6" fill="none" stroke="#2B1D14" strokeWidth="2.5" />
    {lights.map(([cx, cy, fill]) => (
      <circle key={cx} cx={cx} cy={cy} r="7" fill={fill} stroke="#2B1D14" strokeWidth="2.5" />
    ))}
  </svg>
);

/** Full-screen stage for a TV or laptop at the party, and for phones following it: no site header or footer. */
export const PresenterFrame = ({ groupSlug, heading, status, settings, closeLabel, night = false, children }: PresenterFrameProps) => {
  const t = useTranslations('giftday.present');
  const close = closeLabel ?? t('close');
  usePreferredLocale();

  return (
    <div className={cn('flex min-h-dvh flex-col', night ? 'night text-surface' : 'bg-page text-ink')}>
      {night && <Lights />}
      <header className={cn('flex items-center justify-between gap-3', night ? 'mx-auto w-full max-w-xl px-5 pt-1' : 'px-6 py-4')}>
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className={cn('min-w-0 break-words', night ? 'text-[22px] leading-tight' : 'text-xl font-extrabold sm:text-2xl')}>{heading ?? t('page-title')}</h1>
          {status && <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-green-muted">{status}</span>}
        </div>
        <div className="flex shrink-0 gap-1">
          {settings}
          <Tooltip>
            <TooltipTrigger
              render={
                <Link
                  href={`/g/${groupSlug}`}
                  aria-label={close}
                  className={buttonVariants({ variant: night ? 'neutral' : 'ghost', size: 'icon' })}
                />
              }
            >
              <X aria-hidden="true" strokeWidth={2.6} />
            </TooltipTrigger>
            <TooltipContent side="bottom">{close}</TooltipContent>
          </Tooltip>
        </div>
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
};
