import { findStuckGivers, type Exclusion } from '@/lib/draw';
import { MIN_PARTICIPANTS } from '@/lib/schema/group';
import { Check, TriangleAlert } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import type { GroupMember } from './group-data';

type FeasibilityNoteProps = {
  participantIds: string[];
  exclusions: Exclusion[];
  members: GroupMember[];
  /** design/wichtelpost-web WebEinstellungen: also says so in a green box when the draw works. */
  wide?: boolean;
  /** How many keep-apart rows the exclusions come from, for the green box. */
  rowCount?: number;
};

/**
 * Live check with the server's own matching: says nothing while a draw is possible, else names who'd
 * be stuck. The status region stays mounted so a problem that appears is announced.
 */
export const FeasibilityNote = ({ participantIds, exclusions, members, wide = false, rowCount = 0 }: FeasibilityNoteProps) => {
  const t = useTranslations('group.keep-apart.feasibility');
  const format = useFormatter();
  const names = (ids: string[]) => format.list(ids.map((id) => members.find((m) => m.id === id)?.name ?? '?'));
  const tooFew = participantIds.length < MIN_PARTICIPANTS;
  const stuck = !tooFew && findStuckGivers(participantIds, exclusions);

  if (wide) {
    const box = 'flex items-center gap-3.5 rounded-xl border-2 px-4 py-3 text-[15px] font-extrabold';
    return (
      <div role="status">
        {tooFew ? (
          <p className="text-[15px] font-bold text-muted">{t('too-few', { min: MIN_PARTICIPANTS })}</p>
        ) : stuck ? (
          <p className={`${box} border-red-dark bg-[#f8d9d3] text-[#7a1222]`}>
            <TriangleAlert aria-hidden="true" className="size-5 shrink-0" />
            {t('stuck', { givers: names(stuck.givers), receivers: names(stuck.receivers), count: stuck.receivers.length })}
          </p>
        ) : (
          <p className={`${box} border-green bg-[#ddebdd] text-pine`}>
            <Check aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.8} />
            {t('works', { people: participantIds.length, rows: rowCount, min: MIN_PARTICIPANTS })}
          </p>
        )}
      </div>
    );
  }

  return (
    <div role="status">
      {tooFew && <p className="text-muted">{t('too-few', { min: MIN_PARTICIPANTS })}</p>}
      {stuck && (
        <p className="flex gap-2 text-danger">
          <TriangleAlert aria-hidden="true" className="size-5 shrink-0" />
          {t('stuck', { givers: names(stuck.givers), receivers: names(stuck.receivers), count: stuck.receivers.length })}
        </p>
      )}
    </div>
  );
};
