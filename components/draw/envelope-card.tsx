import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';

const Star = ({ className }: { className: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
    <path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z" fill="#D7263D" stroke="#2B1D14" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

const flap = 'absolute top-0 left-0 w-full';
const flapPath = { fill: '#B81E33', stroke: '#2B1D14', strokeWidth: 2.5, strokeLinejoin: 'round' as const };

/**
 * The closed red envelope (design/wichtelpost): tapping opens the letter with your giftee. `letter`: the one on the
 * letter page, which on wide screens is the big "break the seal" envelope (design/wichtelpost-web).
 */
export const EnvelopeCard = ({ onOpen, letter = false }: { onOpen: () => void; letter?: boolean }) => {
  const t = useTranslations('draw.reveal');
  const big = (wide: string) => (letter ? wide : '');
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'relative block h-[220px] w-full rotate-[0.8deg] overflow-hidden rounded-xl border-(length:--border-width) border-outline bg-primary text-white shadow-lg lg:shadow-[6px_6px_0_var(--color-outline)]',
        letter ? 'lg:h-[440px] lg:-rotate-1 lg:rounded-2xl lg:shadow-[8px_8px_0_var(--color-outline)]' : 'lg:h-[250px] lg:rotate-1'
      )}
    >
      <svg viewBox="0 0 345 120" preserveAspectRatio="none" aria-hidden="true" className={cn(flap, 'h-[120px]', big('lg:hidden'))}>
        <path d="M0 0 L172.5 105 L345 0" {...flapPath} />
      </svg>
      {letter && (
        <svg viewBox="0 0 640 250" preserveAspectRatio="none" aria-hidden="true" className={cn(flap, 'hidden h-[250px] lg:block')}>
          <path d="M0 0 L320 220 L640 0" {...flapPath} />
        </svg>
      )}
      <span
        className={cn(
          'absolute top-[70px] left-[calc(50%-36px)] flex size-[72px] items-center justify-center rounded-full border-(length:--border-width) border-outline bg-gold shadow-md',
          letter ? 'lg:top-[158px] lg:left-[calc(50%-60px)] lg:size-[120px] lg:shadow-[4px_4px_0_var(--color-outline)]' : 'lg:top-[82px] lg:left-[calc(50%-40px)] lg:size-20'
        )}
      >
        <Star className={cn('size-[34px]', letter ? 'lg:size-14' : 'lg:size-[38px]')} />
      </span>
      <span className={cn('absolute inset-x-0 bottom-[18px] flex flex-col items-center gap-0.5 px-1 text-center', letter ? 'lg:bottom-[34px] lg:gap-1.5' : 'lg:bottom-5')}>
        <span className={cn('font-heading text-[22px]', !letter && 'lg:text-[26px]', big('lg:hidden'))}>{t('envelope-title')}</span>
        {letter && <span className="hidden font-heading text-[40px] lg:inline">{t('seal-title')}</span>}
        <span className="text-sm font-extrabold text-primary-muted lg:hidden">{t('envelope-hint')}</span>
        <span className={cn('hidden font-extrabold text-primary-muted lg:inline', letter ? 'text-[17px]' : 'text-[15px]')}>
          {t(letter ? 'seal-hint' : 'envelope-hint-click')}
        </span>
      </span>
    </button>
  );
};
