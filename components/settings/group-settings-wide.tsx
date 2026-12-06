import { PendingRequestsWide } from '@/components/group/pending-requests';
import type { GroupData } from '@/components/group/group-data';
import { WichtelHat } from '@/components/post-art';
import { WideSettingsRows } from '@/components/ui/settings-group';
import { SectionNav, WebDisclosure, WebIconTile, WebPageTitle, WebPanel, WebSettingsLayout, type SectionNavItem } from '@/components/ui/web-panel';
import { drawsNames, isBeforeDraw } from '@/lib/schema/edition';
import { CalendarDays, ChevronLeft, Gift, PenLine, Shuffle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { AvoidPreviousSetting } from './avoid-previous-setting';
import { DangerZoneWide } from './danger-zone';
import { EditionForm } from './edition-form';
import { GiftDayRows } from './gift-day-rows';
import { GroupNameForm } from './group-name-form';
import { GroupTimeZoneForm } from './group-time-zone-form';
import { KeepApartSection } from './keep-apart-section';
import { PeopleSettingsWide } from './people-settings';

type Organizer = NonNullable<GroupData['organizer']>;

/** Rows of switches and selects in a panel, divided by dashed lines. */
const panelRows = 'flex flex-col divide-y-2 divide-dashed divide-tan px-7 py-1 *:py-5';

/**
 * /g/[slug]/settings from lg on, laid out as design/wichtelpost-web WebEinstellungen: the sections in one column, a nav
 * with the number of join requests beside them. The sections and their order are the phone layout's.
 */
export const GroupSettingsWide = ({ group, organizer }: { group: GroupData; organizer: Organizer }) => {
  const t = useTranslations('settings');
  const { edition, slug } = group;
  const draws = !edition || drawsNames(edition);
  const requests = group.members.filter((m) => m.status === 'requested').length;
  const showDanger = edition?.status === 'drawn' || group.me.isOwner;

  const nav: SectionNavItem[] = [
    ...(edition ? [{ id: 'edition', label: t('wide.edition') }] : []),
    { id: 'people', label: t('people.title'), count: requests },
    ...(draws ? [{ id: 'draw', label: t('draw-title') }] : []),
    ...(draws && edition ? [{ id: 'gift-day', label: t('gift-day') }] : []),
    { id: 'group', label: t('group-name.title') },
    ...(showDanger ? [{ id: 'danger', label: t('danger.title'), danger: true }] : []),
  ];

  return (
    <div className="flex flex-col gap-[30px] lg:-mt-3 lg:pb-4">
      <div className="flex flex-col gap-2.5">
        <Link href={`/g/${slug}`} className="inline-flex items-center gap-1.5 self-start text-[16px] leading-[normal] font-black text-ink no-underline">
          <ChevronLeft aria-hidden="true" className="size-[18px]" strokeWidth={2.6} />
          {t('back', { group: group.name })}
        </Link>
        <WebPageTitle title={t('title')} note={edition ? t('wide.for', { edition: edition.title }) : undefined} />
      </div>
      <WebSettingsLayout
        main={
          <WideSettingsRows.Provider value>
            {edition && (
              <WebPanel
                id="edition"
                title={t('wide.edition')}
                subtitle={t('wide.edition-subtitle')}
                icon={<WebIconTile icon={CalendarDays} className="-rotate-4 bg-green text-white" />}
              >
                <EditionForm
                  key={edition.number}
                  groupSlug={slug}
                  edition={edition}
                  takenTitles={group.editions.filter((e) => e.number !== edition.number).map((e) => e.title)}
                  wide
                />
              </WebPanel>
            )}
            <PendingRequestsWide group={group} />
            <PeopleSettingsWide group={group} edition={edition} />
            {draws && (
              <WebPanel id="draw" title={t('draw-title')} subtitle={t('wide.draw-subtitle')} icon={<WebIconTile icon={Shuffle} className="-rotate-3 bg-gold text-ink" />}>
                <KeepApartSection
                  group={group}
                  edition={edition}
                  organizer={organizer}
                  wide
                  before={
                    edition?.hasPreviousEdition &&
                    isBeforeDraw(edition) && (
                      <div className="border-b-2 border-dashed border-tan pb-5">
                        <AvoidPreviousSetting groupSlug={slug} edition={edition} />
                      </div>
                    )
                  }
                />
              </WebPanel>
            )}
            {draws && edition && (
              <WebPanel id="gift-day" title={t('gift-day')} subtitle={t('wide.gift-day-subtitle')} icon={<WebIconTile icon={Gift} className="rotate-4 bg-primary text-white" />}>
                <div className={panelRows}>
                  <GiftDayRows groupSlug={slug} edition={edition} />
                </div>
              </WebPanel>
            )}
            <WebDisclosure
              id="group"
              title={t('group-name.title')}
              subtitle={t('wide.group-subtitle', { group: group.name })}
              icon={<WebIconTile icon={PenLine} className="-rotate-3 bg-surface text-ink" />}
            >
              <div className="flex flex-col gap-[22px] px-7 pt-1 pb-[26px]">
                <GroupNameForm slug={slug} name={group.name} wide />
                <GroupTimeZoneForm slug={slug} timeZone={group.timeZone} wide />
              </div>
            </WebDisclosure>
            <DangerZoneWide group={group} edition={edition} />
          </WideSettingsRows.Provider>
        }
        aside={
          <>
            <SectionNav label={t('on-this-page')} items={nav} />
            <div className="flex items-end gap-2.5">
              <WichtelHat hat="#1E6B4A" className="size-[70px] flex-none -rotate-8" />
              <p className="font-hand text-[24px] leading-[1.15] font-bold text-muted">{t('wide.only-organizer')}</p>
            </div>
          </>
        }
      />
    </div>
  );
};
