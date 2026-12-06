import { type EditionKind } from '@/lib/schema/edition';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import { phaseLabel, phases, type Phase } from './edition-phase';

/** A step pill of the create flow's track: done and current as candy cane, the rest dashed. */
export const stepSegmentClass = (index: number, current: number) =>
  cn(
    'h-3.5 w-16 rounded-full border-(length:--border-width)',
    index <= current ? 'candy border-outline' : 'border-dashed border-line',
  );

const Star = ({ className, style }: { className?: string; style?: React.CSSProperties }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} style={style}>
    <path
      d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z"
      fill="#F2B632"
      stroke="#2B1D14"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Where an edition is, drawn as a candy-cane bar with a star at the current phase (design/wichtelpost).
 * A status, not navigation: the labels underneath name the five phases, the current one in red.
 */
export const PhaseStepper = ({ phase, kind, className }: { phase: Phase; kind?: EditionKind; className?: string }) => {
  const t = useTranslations('group.phase');
  const current = phases.indexOf(phase);
  // The star sits over the middle of the current label: five columns, so 10%, 30%, ... 90%.
  const at = `${10 + current * 20}%`;

  return (
    <div className={cn('relative pt-1', className)}>
      <div aria-hidden="true" className="h-[18px] overflow-hidden rounded-full border-(length:--border-width) border-outline bg-white lg:h-5">
        <div className="candy h-full border-r-(length:--border-width) border-outline" style={{ width: at }} />
      </div>
      <Star className="absolute -top-0.5 size-[30px] -translate-x-1/2 lg:-top-[3px] lg:size-[34px]" style={{ left: at }} />
      <ol aria-label={t('label')} className="mt-2 grid grid-cols-5 text-center text-[11px] leading-tight font-extrabold text-muted lg:mt-2.5 lg:text-[13px] lg:leading-[1.36]">
        {phases.map((step, index) => (
          <li
            key={step}
            aria-current={index === current ? 'step' : undefined}
            className={cn('break-normal', index === current && 'font-black text-red-dark')}
          >
            {t(phaseLabel(step, kind))}
            {index < current && <span className="sr-only"> {t('done-state')}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
};
