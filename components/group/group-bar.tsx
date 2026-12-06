import { WichtelLogo } from '@/components/wichtel-logo';
import { ManageMenu } from '@/components/manage/manage-menu';
import { buttonVariants } from '@/components/ui/button';
import { ChevronLeft, SlidersHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { GroupData } from './group-data';

const back = buttonVariants({ variant: 'neutral', size: 'sm', className: 'h-11 gap-1.5 pr-3.5 pl-2' });

/**
 * The group page's header bar (design/wichtelpost): back to the groups, the Wichtel in the middle, settings for the
 * organizer. In the giftee letter (`onBack`), back leads to the group instead.
 */
export const GroupBar = ({ group, onBack }: { group: GroupData; onBack?: () => void }) => {
  const t = useTranslations('group');
  const settings = <OrganizerActions group={group} />;

  if (onBack) {
    return (
      <>
        <button type="button" onClick={onBack} className={back}>
          <ChevronLeft aria-hidden="true" strokeWidth={2.6} className="size-5!" />
          <span className="max-w-52 truncate">{group.name}</span>
        </button>
        <WichtelLogo aria-hidden="true" className="size-10" />
      </>
    );
  }
  return (
    <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2">
      <Link href="/app" className={`${back} justify-self-start`}>
        <ChevronLeft aria-hidden="true" strokeWidth={2.6} className="size-5!" />
        {t('back')}
      </Link>
      <WichtelLogo aria-hidden="true" className="size-10" />
      <div className="flex items-center justify-self-end gap-2">{settings}</div>
    </div>
  );
};

const OrganizerActions = ({ group }: { group: GroupData }) => {
  const t = useTranslations('group');
  return (
    <>
      <ManageMenu group={group} />
      {group.me.isOrganizer && (
        <Link href={`/g/${group.slug}/settings`} aria-label={t('settings-link')} className={buttonVariants({ variant: 'neutral', size: 'icon' })}>
          <SlidersHorizontal aria-hidden="true" />
        </Link>
      )}
    </>
  );
};

const textBack = 'inline-flex min-h-11 items-center gap-1.5 text-base font-black text-ink no-underline';

/**
 * Wide screens (design/wichtelpost-web): the header holds the app nav, so the group bar's back link and organizer
 * actions sit above the group's title instead. In the giftee letter, back leads to the group.
 */
export const GroupBackRow = ({ group, onBack }: { group: GroupData; onBack?: () => void }) => {
  const t = useTranslations('group');
  const chevron = <ChevronLeft aria-hidden="true" strokeWidth={2.6} className="size-5" />;
  return (
    <div className="-my-[11px] hidden items-center justify-between gap-4 lg:flex">
      {onBack ? (
        <button type="button" onClick={onBack} className={textBack}>
          {chevron}
          {group.name}
        </button>
      ) : (
        <Link href="/app" className={textBack}>
          {chevron}
          {t('back-all')}
        </Link>
      )}
      {!onBack && (
        <div className="flex items-center gap-2">
          <OrganizerActions group={group} />
        </div>
      )}
    </div>
  );
};
