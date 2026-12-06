import { FieldSeparator } from '@/components/ui/field';
import { authClient } from '@/lib/client/auth';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/router';
import { KeyForm } from './key-form';
import { PairPanel } from './pair-panel';
import { PasskeyButton } from './passkey-button';

/**
 * The saved key link, a passkey, or a phone that is already signed in (lib/pairing.ts); then on to `redirect` (a
 * same-origin path). No email (lib/key.ts).
 */
export const SignInFlow = ({ redirect }: { redirect: string }) => {
  const t = useTranslations('auth');
  const router = useRouter();

  const done = async () => {
    // The session store only refreshes itself after some sign-in paths.
    authClient.$store.notify('$sessionSignal');
    await router.replace(redirect);
  };

  return (
    <div className="flex flex-col gap-5">
      <KeyForm onSignedIn={() => void done()} />
      {/* The label sits on the card, not the page. */}
      <FieldSeparator className="*:data-[slot=field-separator-content]:bg-surface [&_[role=separator]]:border-dashed">
        {t('or')}
      </FieldSeparator>
      <PasskeyButton onSignedIn={done} />
      <PairPanel onSignedIn={() => void done()} />
    </div>
  );
};
