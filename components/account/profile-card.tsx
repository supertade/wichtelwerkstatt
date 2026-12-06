import { avatarFills } from '@/components/group/person-avatar';
import { initialsOf } from '@/components/shell/user-badge';
import type { RouterOutputs } from '@/lib/client/trpc';
import { useTranslations } from 'next-intl';
import { AvatarColorSelect } from './avatar-color-select';
import { NameForm } from './name-form';

interface ProfileCardProps {
  me: RouterOutputs['account']['get'];
  /** Unknown while the groups load: the line then shows only the name. */
  groupCount?: number;
  /** design/wichtelpost-web WebKonto: larger, in the chosen colour, with the colour picker inside. */
  wide?: boolean;
}

/** Who I am in my groups, on an airmail-framed card (design/wichtelpost): initials, name in hand, the name form. */
export const ProfileCard = ({ me, groupCount, wide = false }: ProfileCardProps) => {
  const t = useTranslations('account.profile');
  const summary = groupCount !== undefined && t('summary', { groups: groupCount, year: me.memberSince });

  if (wide) {
    return (
      <section id="profil" aria-label={t('title')} className="airmail scroll-mt-6 rounded-[20px] border-(length:--border-width) border-outline p-2.5 shadow-[6px_6px_0_var(--color-outline)] [--airmail:12px]">
        <div className="flex flex-col gap-[22px] rounded-[11px] bg-surface px-7 py-[26px]">
          <div className="flex flex-wrap items-center gap-[18px]">
            <span
              aria-hidden="true"
              className={`grid size-[76px] shrink-0 -rotate-6 place-items-center rounded-full border-(length:--border-width) border-outline font-heading text-[32px] shadow-md ${avatarFills[me.avatarColor ?? 'gold']}`}
            >
              {initialsOf(me.name)}
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-hand text-[44px] leading-none font-bold">{me.name}</span>
              {summary && <span className="text-[15px] font-extrabold text-muted">{summary}</span>}
            </div>
          </div>
          <NameForm name={me.name} email={me.email} wide />
          <AvatarColorSelect name={me.name} color={me.avatarColor} wide />
        </div>
      </section>
    );
  }

  return (
    <section aria-label={t('title')} className="airmail rounded-2xl border-(length:--border-width) border-outline p-[7px] shadow-lg">
      <div className="flex flex-col gap-4 rounded-[9px] bg-surface px-4 py-[18px]">
        <div className="flex items-center gap-3.5">
          <span
            aria-hidden="true"
            className="grid size-[60px] shrink-0 -rotate-6 place-items-center rounded-full border-(length:--border-width) border-outline bg-gold font-heading text-[22px]"
          >
            {initialsOf(me.name)}
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-hand text-[32px] leading-none font-bold">{me.name}</span>
            {summary && <span className="text-sm font-extrabold text-muted">{summary}</span>}
          </div>
        </div>
        <NameForm name={me.name} email={me.email} />
      </div>
    </section>
  );
};
