import { SettingsGroup, SettingsRow } from '@/components/ui/settings-group';
import { authClient } from '@/lib/client/auth';
import { useTRPC, type RouterOutputs } from '@/lib/client/trpc';
import { useWide } from '@/lib/client/use-wide';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { AccountSettingsWide } from './account-settings-wide';
import { AddressBook } from './address-book';
import { AvatarColorSelect } from './avatar-color-select';
import { DeleteAccountDialog } from './delete-account-dialog';
import { ExportButton } from './export-button';
import { KeyLinkRow } from './key-link-row';
import { LanguageSelect } from './language-select';
import { PasskeyList } from './passkey-list';
import { ProfileCard } from './profile-card';
import { SignOutEverywhere } from './sign-out-everywhere';

/** A cream card with a heading and dashed rows, as "Post per E-Mail" in design/wichtelpost. */
const AccountCard = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col rounded-2xl border-(length:--border-width) border-outline bg-surface px-4 py-1 shadow-lg">
    <h2 className="mt-4 mb-1 text-[22px]">{title}</h2>
    <div className="flex flex-col divide-y-2 divide-dashed divide-tan *:py-3.5">{children}</div>
  </section>
);

/**
 * Laid out as design/wichtelpost's Konto: profile, then signing in (where the design has email settings, which this
 * app doesn't send), language, the rarely used rest collapsed, and sign out / delete as plain links at the end.
 */
export const AccountSettings = ({ me }: { me: RouterOutputs['account']['get'] }) => {
  const t = useTranslations('account');
  const tShell = useTranslations('shell');
  const groups = useQuery(useTRPC().account.groups.queryOptions());
  const wide = useWide();

  if (wide) return <AccountSettingsWide me={me} groupCount={groups.data?.length} />;

  return (
    <div className="flex flex-col gap-[22px]">
      <ProfileCard me={me} groupCount={groups.data?.length} />
      <AccountCard title={t('security.title')}>
        {!me.email && <KeyLinkRow />}
        <SettingsRow label={t('passkeys.title')} description={t('passkeys.description')} below={<PasskeyList email={me.email ?? me.name} />} />
        <SettingsRow label={t('sessions.title')} description={t('sessions.description')}>
          <SignOutEverywhere />
        </SettingsRow>
      </AccountCard>
      <section className="rounded-2xl border-(length:--border-width) border-outline bg-surface px-4 py-3.5 shadow-lg">
        <LanguageSelect />
      </section>
      <SettingsGroup id="more" title={t('more.title')} description={t('more.description')} collapsible>
        <SettingsRow label={t('address.title')} description={t('address.description')} below={<AddressBook />} />
        <AvatarColorSelect name={me.name} color={me.avatarColor} />
        <SettingsRow label={t('export.description')}>
          <ExportButton />
        </SettingsRow>
      </SettingsGroup>
      <div className="flex flex-col gap-1">
        <button
          type="button"
          className="h-12 self-start px-1 text-left font-black"
          onClick={async () => {
            await authClient.signOut();
            // A full load: drops the cached data and beats this page's sign-in redirect.
            location.assign('/');
          }}
        >
          {tShell('sign-out')}
        </button>
        <DeleteAccountDialog />
      </div>
    </div>
  );
};
