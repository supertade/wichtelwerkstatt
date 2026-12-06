import { phaseLabel, phaseOf, type Phase } from '@/components/group/edition-phase';
import type { RouterOutputs } from '@/lib/client/trpc';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { CountdownText } from './gift-day-label';

export type DashboardGroup = RouterOutputs['account']['groups'][number];

/** Phase pill colours (design/wichtelpost): shopping green, drawing gold, gift day red, the rest cream. */
const pillTone: Record<Phase, string> = {
  join: 'bg-surface text-ink',
  draw: 'bg-gold text-ink',
  shop: 'bg-green text-white',
  giftday: 'bg-primary text-white',
  done: 'bg-surface text-ink',
};

export const PhasePill = ({ phase, label, className }: { phase: Phase; label: string; className?: string }) => (
  <span className={cn('shrink-0 rounded-full border-2 border-outline px-2.5 py-1 text-[13px] font-black lg:px-3', pillTone[phase], className)}>{label}</span>
);

/** One group as an airmail envelope; a round still being set up as a dashed draft. `tilt`: alternate cards lean a little. */
export const GroupCard = ({ group, tilt = 0 }: { group: DashboardGroup; tilt?: number }) => {
  const t = useTranslations();
  const { edition } = group;
  const phase = edition && phaseOf(edition.status, edition.participantCount);
  const draft = !group.archived && (edition?.status === 'draft' || edition?.status === 'open') && !edition.giftDay;
  const subtitle = [
    edition?.title ?? t('dashboard.no-edition'),
    group.memberCount > 1 ? t('dashboard.people', { count: group.memberCount }) : t('dashboard.only-you'),
    group.role !== 'member' && group.memberCount > 1 ? t('dashboard.you-organize') : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Link
      href={`/g/${group.slug}`}
      className={cn(
        'flex h-full overflow-hidden rounded-2xl border-(length:--border-width) border-outline text-ink no-underline',
        draft ? 'border-dashed bg-surface/60' : 'bg-surface shadow-lg',
      )}
      style={tilt ? { transform: `rotate(${tilt}deg)` } : undefined}
    >
      {!draft && <span aria-hidden="true" className="airmail w-3.5 shrink-0 border-r-(length:--border-width) border-outline lg:w-4" />}
      <span className={cn('flex flex-1 flex-col p-4 lg:p-5', draft ? 'gap-2.5 lg:gap-3' : 'gap-3 lg:gap-3.5')}>
        <span className="flex items-start justify-between gap-2.5">
          <span className="flex min-w-0 flex-col">
            <span className="font-heading text-2xl leading-[1.1] break-words lg:text-[28px]">{group.name}</span>
            <span className="text-sm font-bold text-muted lg:text-[15px]">{subtitle}</span>
          </span>
          {group.archived ? (
            <PhasePill phase="done" label={t('dashboard.archived')} />
          ) : (
            phase && <PhasePill phase={phase} label={t(`group.phase.${phaseLabel(phase, edition.kind)}`)} />
          )}
        </span>
        {edition?.giftDay && edition.status !== 'done' ? (
          <span className="border-t-2 border-dashed border-tan pt-2.5 text-[15px] font-extrabold lg:pt-3 lg:text-base">
            <CountdownText date={edition.giftDay} time={edition.giftTime} timeZone={edition.timeZone} variant="until" bigClassName="text-[28px] text-primary lg:text-[32px]" />
          </span>
        ) : (
          !edition?.giftDay && <span className="font-hand text-2xl text-muted lg:text-[28px]">{t('dashboard.gift-day.none')}</span>
        )}
      </span>
    </Link>
  );
};
