import type { GroupData, GroupEdition } from '@/components/group/group-data';
import { useRefreshEdition } from '@/components/draw/use-refresh-edition';
import { InvitePeople } from '@/components/group/invite-people';
import { JoinLinkSettings } from '@/components/group/join-link-settings';
import { FieldError } from '@/components/ui/field';
import { SettingsGroup, SettingsRow } from '@/components/ui/settings-group';
import { WebIconTile, WebPanel } from '@/components/ui/web-panel';
import { useTRPC } from '@/lib/client/trpc';
import { drawsNames, isBeforeDraw } from '@/lib/schema/edition';
import { useMutation } from '@tanstack/react-query';
import { ChevronDown, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PersonRow } from './person-row';
import { settingsErrorKey } from './settings-error';

/** Everyone in the group with who's in this edition, resend and remove; under it, the join link and email invites. */
export const PeopleSettings = ({ group, edition }: { group: GroupData; edition: GroupEdition | null }) => {
  const t = useTranslations('settings');
  const tShare = useTranslations('group.share');
  const joinLink = group.organizer?.joinLink;

  return (
    <SettingsGroup
      id="people"
      title={t('people.title')}
      icon={Users}
      description={edition ? t('people.in-edition', { count: edition.participantIds.length }) : tShare('joined', { count: group.joinedCount })}
    >
      {edition && <PeopleList group={group} edition={edition} />}
      <SettingsRow
        label={tShare('title')}
        description={edition && tShare('joined', { count: group.joinedCount })}
        below={
          <InvitePeople
            slug={group.slug}
            groupName={group.name}
            joinLink={joinLink}
            linkExtra={<LinkSettings group={group} />}
          />
        }
      />
    </SettingsGroup>
  );
};

const LinkSettings = ({ group, wide }: { group: GroupData; wide?: boolean }) => {
  const tShare = useTranslations('group.share');
  const joinLink = group.organizer?.joinLink;
  if (!joinLink) return null;
  return (
    <details
      className={
        wide
          ? 'group/link-settings rounded-xl border-(length:--border-width) border-outline bg-surface px-4'
          : 'group/link-settings border-2 border-outline'
      }
    >
      <summary
        className={
          wide
            ? 'flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-2 text-[16px] font-black [&::-webkit-details-marker]:hidden'
            : 'flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 font-semibold hover:bg-page group-open/link-settings:border-b-2 group-open/link-settings:border-dashed group-open/link-settings:border-outline [&::-webkit-details-marker]:hidden'
        }
      >
        {tShare('settings.title')}
        <ChevronDown aria-hidden="true" className="size-5 shrink-0 transition-transform group-open/link-settings:rotate-180" />
      </summary>
      <div className={wide ? 'pt-1 pb-4' : 'p-3'}>
        <JoinLinkSettings slug={group.slug} joinLink={joinLink} />
      </div>
    </details>
  );
};

/** design/wichtelpost-web WebEinstellungen: the people as rows, the invite link in a sand-coloured bar below. */
export const PeopleSettingsWide = ({ group, edition }: { group: GroupData; edition: GroupEdition | null }) => {
  const t = useTranslations('settings.people');
  const tShare = useTranslations('group.share');
  const people = group.members.filter((m) => m.status !== 'requested').length;
  const approval = group.organizer?.joinLink?.requiresApproval;

  return (
    <WebPanel
      id="people"
      title={t('title')}
      subtitle={edition ? t('wide-count', { people, ticked: edition.participantIds.length }) : tShare('joined', { count: group.joinedCount })}
      icon={<WebIconTile icon={Users} className="rotate-3 bg-surface text-ink" />}
    >
      {edition && (
        <div className="px-7 py-1.5">
          <PeopleList group={group} edition={edition} wide />
        </div>
      )}
      <div className="flex flex-col gap-3.5 border-t-(length:--border-width) border-dashed border-tan bg-[#f6e8cf] px-7 pt-[22px] pb-[26px]">
        <div className="flex flex-col">
          <h3 className="font-sans text-[18px] font-black">{tShare('title')}</h3>
          <span className="text-[15px] font-bold text-muted">{t(approval ? 'invite-help-approval' : 'invite-help')}</span>
        </div>
        <InvitePeople slug={group.slug} groupName={group.name} joinLink={group.organizer?.joinLink} wide linkExtra={<LinkSettings group={group} wide />} />
      </div>
    </WebPanel>
  );
};

const PeopleList = ({ group, edition, wide = false }: { group: GroupData; edition: GroupEdition; wide?: boolean }) => {
  const t = useTranslations('settings');
  const trpc = useTRPC();
  const refresh = useRefreshEdition(group.slug);
  const setParticipants = useMutation(trpc.settings.setParticipants.mutationOptions({ onSuccess: () => void refresh() }));
  const beforeDraw = isBeforeDraw(edition);
  const people = group.members.filter((m) => m.status !== 'requested');
  const tick = (memberId: string, checked: boolean) =>
    setParticipants.mutate({
      groupSlug: group.slug,
      editionNumber: edition.number,
      memberIds: checked ? [...edition.participantIds, memberId] : edition.participantIds.filter((id) => id !== memberId),
    });

  return (
    <div className={wide ? 'flex flex-col' : 'flex flex-col gap-3'}>
      {!beforeDraw && <p className={wide ? 'pt-4 text-[15px] font-bold text-muted' : 'text-sm text-muted'}>{!drawsNames(edition) ? t('people.locked') : t('people.drawn')}</p>}
      {setParticipants.error && <FieldError>{t(`errors.${settingsErrorKey(setParticipants.error)}`)}</FieldError>}
      <ul className={wide ? 'flex flex-col divide-y-2 divide-dashed divide-tan' : 'flex flex-col divide-y-2 divide-dashed divide-outline'}>
        {people.map((person) => (
          <PersonRow
            key={person.id}
            groupSlug={group.slug}
            editionTitle={edition.title}
            person={person}
            isMe={person.id === group.me.memberId}
            isOwner={group.me.isOwner}
            editionStatus={edition.status}
            editionKind={edition.kind}
            members={group.members}
            wide={wide}
            ticked={
              beforeDraw && (person.status === 'joined' || person.status === 'invited')
                ? {
                    checked: edition.participantIds.includes(person.id),
                    busy: setParticipants.isPending,
                    onChange: (checked) => tick(person.id, checked),
                  }
                : undefined
            }
          />
        ))}
      </ul>
    </div>
  );
};
