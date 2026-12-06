import { DrawNamesButton } from '@/components/draw/draw-names-button';
import { useTranslations } from 'next-intl';
import type { GroupData } from './group-data';

/** Group name with edition, size and kind (design/wichtelpost); for the organizer Draw names while open. */
export const GroupHeader = ({ group }: { group: GroupData }) => {
  const t = useTranslations('group');
  const { edition } = group;
  const people = edition ? edition.participantIds.length : group.members.filter((m) => m.status === 'joined').length;
  const line = [edition?.title, t('people-count', { count: people }), edition && t(`kind.${edition.kind ?? 'secretSanta'}`)]
    .filter(Boolean)
    .join(' · ');

  return (
    <header className="flex flex-col gap-1.5">
      <h1 tabIndex={-1} className="text-[44px] leading-none break-words outline-none lg:text-[64px]">
        {group.name}
      </h1>
      <p className="text-base font-extrabold text-muted lg:text-lg lg:leading-[1.36]">{line}</p>
      {group.me.isOrganizer && edition?.isCurrent && edition.status === 'open' && (
        <div className="mt-3">
          <DrawNamesButton group={group} edition={edition} />
        </div>
      )}
    </header>
  );
};
