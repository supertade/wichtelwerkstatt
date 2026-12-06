import { Button } from '@/components/ui/button';
import { SectionNav, WebCard, WebIconTile, WebPanel, WebRow, WebSettingsLayout } from '@/components/ui/web-panel';
import { authClient } from '@/lib/client/auth';
import type { RouterOutputs } from '@/lib/client/trpc';
import { Key, Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { AddressGrid } from './address-book';
import { DeleteAccountDialog } from './delete-account-dialog';
import { ExportButton } from './export-button';
import { KeyLinkRow } from './key-link-row';
import { LanguageSelect } from './language-select';
import { PasskeyList } from './passkey-list';
import { ProfileCard } from './profile-card';
import { SignOutEverywhere } from './sign-out-everywhere';

const signOut = async () => {
  await authClient.signOut();
  // A full load: drops the cached data and beats this page's sign-in redirect.
  location.assign('/');
};

const dashedRow = 'border-b-2 border-dashed border-tan';

/** /account from lg on, laid out as design/wichtelpost-web WebKonto: the sections in one column, a nav beside them. */
export const AccountSettingsWide = ({ me, groupCount }: { me: RouterOutputs['account']['get']; groupCount?: number }) => {
  const t = useTranslations('account');
  const sections = [
    { id: 'profil', label: t('nav.profile') },
    { id: 'anmelden', label: t('nav.sign-in') },
    { id: 'adressen', label: t('address.title') },
    { id: 'sprache', label: t('language.label') },
    { id: 'daten', label: t('export.title') },
    { id: 'ende', label: t('end.title'), danger: true },
  ];

  return (
    <WebSettingsLayout
      main={
        <>
          <ProfileCard me={me} groupCount={groupCount} wide />
          <WebPanel
            id="anmelden"
            title={t('security.title')}
            subtitle={t('security.subtitle')}
            icon={<WebIconTile icon={Key} className="-rotate-4 bg-gold text-ink" />}
          >
            <div className="px-7 py-1.5">
              {!me.email && (
                <div className={dashedRow}>
                  <KeyLinkRow wide />
                </div>
              )}
              <div className={`flex flex-col gap-3.5 py-5 ${dashedRow}`}>
                <div className="flex flex-col gap-1">
                  <h3 className="font-sans text-[18px] font-black">{t('passkeys.title')}</h3>
                  <p className="text-[15px] leading-normal font-bold text-muted">{t('passkeys.description')}</p>
                </div>
                <PasskeyList email={me.email ?? me.name} wide />
              </div>
              <WebRow title={t('sessions.title')} description={t('sessions.description')} action={<SignOutEverywhere wide />} />
            </div>
          </WebPanel>
          <WebPanel
            id="adressen"
            title={t('address.title')}
            subtitle={t('address.description-wide')}
            icon={<WebIconTile icon={Mail} className="rotate-3 bg-primary text-white" />}
          >
            <div className="px-7 py-6">
              <AddressGrid name={me.name} />
            </div>
          </WebPanel>
          <WebCard id="sprache" className="py-5">
            <LanguageSelect wide />
          </WebCard>
          <WebCard id="daten" className="flex flex-wrap items-center gap-x-6 gap-y-3.5 py-[22px]">
            <div className="flex flex-[1_1_320px] flex-col gap-1">
              <h2 className="text-[26px]">{t('export.title')}</h2>
              <span className="text-[15px] leading-normal font-bold text-muted">{t('export.description-wide')}</span>
            </div>
            <ExportButton wide />
          </WebCard>
          <section
            id="ende"
            aria-labelledby="ende-title"
            className="danger-stripes flex scroll-mt-6 flex-col gap-4 rounded-[18px] border-(length:--border-width) border-outline px-7 py-[22px] shadow-[6px_6px_0_var(--color-outline)]"
          >
            <h2 id="ende-title" className="text-[26px]">
              {t('end.title')}
            </h2>
            <div className="flex flex-wrap gap-3.5">
              <Button variant="neutral" className="h-[52px] px-[22px]" onClick={() => void signOut()}>
                {t('end.sign-out')}
              </Button>
              <DeleteAccountDialog wide />
            </div>
            <span className="text-[14px] font-extrabold text-[#7a1222]">{t('end.hint')}</span>
          </section>
        </>
      }
      aside={
        <>
          <SectionNav label={t('nav.label')} items={sections} />
          <p className="m-0 -rotate-[1.5deg] font-hand text-[24px] leading-[1.15] font-bold text-muted">
            {t('wishlist-hint')}{' '}
            <Link href="/wishlist" className="text-red-dark hover:text-ink">
              {t('wishlist-link')}
            </Link>
          </p>
        </>
      }
    />
  );
};
