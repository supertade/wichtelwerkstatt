import { Alert, AlertDescription } from '@/components/ui/alert';
import { LogoAnimation } from '@/components/logo-animation/logo-animation';
import { authClient } from '@/lib/client/auth';
import { keySignUp } from '@/lib/client/key';
import { useTRPC } from '@/lib/client/trpc';
import type { JoinPreview } from '@/lib/server/join-preview';
import { useMutation } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/router';
import { useRef, useState } from 'react';
import { appErrorCode, knownAppError } from '../group/app-error-code';
import { KeyLinkCard } from '../key/key-link-card';
import { rememberLocale } from '../shell/remember-locale';
import { JoinIntro } from './join-intro';
import { JoinRequested } from './join-requested';
import { NameForm } from './name-form';

const knownErrors = ['GROUP_FULL', 'JOIN_LINK_INVALID', 'JOIN_REFUSED', 'RATE_LIMITED', 'INVALID_INPUT', 'NAME_TAKEN'] as const;

type JoinFlowProps = { slug: string; token: string; preview: JoinPreview };

/**
 * Join via the group link: signed out, the name creates an account with a personal key link (no email, lib/key.ts),
 * which is shown once before going on. Signed in, joining takes one click; the name only when someone in the group
 * already has the account's.
 */
export const JoinFlow = ({ slug, token, preview }: JoinFlowProps) => {
  const t = useTranslations('join');
  const tAuth = useTranslations('auth');
  const trpc = useTRPC();
  const router = useRouter();
  const locale = useLocale();
  const session = authClient.useSession();
  const [name, setName] = useState('');
  const [ownName, setOwnName] = useState(false);
  const [key, setKey] = useState<string | null>(null);
  // Read in onSuccess, which may run before a re-render shows the new key.
  const keyShown = useRef(false);
  const signUp = useMutation({ mutationFn: keySignUp });
  const accept = useMutation(
    trpc.join.accept.mutationOptions({
      onSuccess: ({ status }) => {
        void session.refetch();
        if (status === 'joined' && !keyShown.current) void router.push(`/g/${slug}`);
      },
      onError: (error) => {
        // Someone here goes by the account's name: ask for one for this group, starting from it. A typed name stays.
        const accountName = session.data?.user.name ?? name;
        if (appErrorCode(error) === 'NAME_TAKEN' && !ownName && accountName) {
          setOwnName(true);
          setName(accountName);
        }
      },
    })
  );

  if (session.isPending) return <LogoAnimation variant="loading" />;

  if (key && accept.isSuccess) {
    const done = () => {
      setKey(null);
      if (accept.data.status === 'joined') void router.push(`/g/${slug}`);
    };
    return (
      <JoinIntro preview={preview}>
        <KeyLinkCard value={key} onContinue={done} />
      </JoinIntro>
    );
  }
  if (accept.data?.status === 'requested') return <JoinRequested organizer={preview.organizerFirstName} />;

  const signedIn = Boolean(session.data);
  const askName = !signedIn || !session.data?.user.name || ownName;
  const join = async () => {
    if (!signedIn) {
      // The new account takes the language of this page (the group's, or the one switched to), read from the cookie.
      rememberLocale(locale);
      const newKey = await signUp.mutateAsync(name.trim()).catch(() => null);
      if (!newKey) return;
      keyShown.current = true;
      setKey(newKey);
      await session.refetch();
      accept.mutate({ groupSlug: slug, token });
      return;
    }
    accept.mutate({ groupSlug: slug, token, ...(askName && { name }) });
  };
  const errorCode = accept.error && appErrorCode(accept.error) !== 'NAME_REQUIRED' && knownAppError(accept.error, knownErrors);
  // Full: a new account here could join nothing and would only be left behind on this device.
  if (preview.full && !signedIn) {
    return (
      <JoinIntro preview={preview}>
        <Alert variant="danger">
          <AlertDescription>{t('errors.GROUP_FULL')}</AlertDescription>
        </Alert>
      </JoinIntro>
    );
  }

  return (
    <JoinIntro preview={preview}>
      {errorCode && (
        <Alert variant="danger">
          <AlertDescription>{t(`errors.${errorCode}`, { name: accept.variables?.name ?? session.data?.user.name ?? '' })}</AlertDescription>
        </Alert>
      )}
      {signUp.isError && (
        <Alert variant="danger">
          <AlertDescription>{tAuth('key.sign-up-failed')}</AlertDescription>
        </Alert>
      )}
      <NameForm
        texts={{
          name: t('details.name'),
          nameHelp: t('details.name-help'),
          signedIn: t('details.signed-in', { email: session.data?.user.name ?? '' }),
          submit: t('details.join'),
        }}
        name={name}
        askName={askName}
        busy={signUp.isPending || accept.isPending || accept.isSuccess}
        onChange={setName}
        onSubmit={() => void join()}
      />
    </JoinIntro>
  );
};
