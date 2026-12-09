import { AuthCard } from '@/components/auth/auth-card';
import { LetterEnvelope } from '@/components/auth/letter-envelope';
import { SignInFlow } from '@/components/auth/sign-in-flow';
import { LogoAnimation } from '@/components/logo-animation/logo-animation';
import { AppShell } from '@/components/shell/app-shell';
import { FlowPage } from '@/components/shell/flow-page';
import { keyPeek, keySignIn, type KeyFailure, type KeyOwner } from '@/lib/client/key';
import { keyFromLink } from '@/lib/key';
import { loadMessages } from '@/messages/load';
import type { GetStaticProps } from 'next';
import { useTranslations } from 'next-intl';
import Head from 'next/head';
import { useEffect, useRef, useState } from 'react';

/** Long enough for the flap to open before the page changes. */
const OPEN_MS = 550;

type State = { step: 'reading' } | { step: 'letter'; key: string; owner: KeyOwner; opening: boolean } | { step: 'failed'; reason: KeyFailure };

/**
 * Where a key link lands (lib/key.ts). The key sits in the fragment, which never reaches the server or its logs;
 * it's read once, then removed from the address bar so it doesn't linger in history. Nobody is signed in until they
 * open the letter: a link alone (say, a stranger's in a chat) can't put someone into another account unnoticed.
 */
export default function KeyPage() {
  const t = useTranslations('auth');
  const started = useRef(false);
  const [state, setState] = useState<State>({ step: 'reading' });

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const key = keyFromLink(location.hash);
    history.replaceState(history.state, '', location.pathname);
    if (!key) return setState({ step: 'failed', reason: 'invalid' });
    void keyPeek(key).then((owner) => {
      // Already this person here: nothing to open.
      if (typeof owner === 'string') setState({ step: 'failed', reason: owner });
      else if (owner.current === 'same') location.replace('/app');
      else setState({ step: 'letter', key, owner, opening: false });
    });
  }, []);

  const open = async () => {
    if (state.step !== 'letter' || state.opening) return;
    setState({ ...state, opening: true });
    const [failed] = await Promise.all([keySignIn(state.key), new Promise((resolve) => setTimeout(resolve, OPEN_MS))]);
    // A full load, so every page starts from the new session.
    if (failed) setState({ step: 'failed', reason: failed });
    else location.replace('/app');
  };

  return (
    <AppShell>
      <Head>
        <title>{t('letter.page-title')}</title>
        <meta name="referrer" content="no-referrer" />
      </Head>
      {state.step === 'failed' ? (
        <AuthCard title={t('key.sign-in-title')} intro={t(`key.${state.reason}`)}>
          <SignInFlow redirect="/app" />
        </AuthCard>
      ) : state.step === 'letter' ? (
        <FlowPage title={t('letter.title')} description={t('letter.hint', { name: state.owner.name })}>
          <div className="flex flex-col gap-5">
            {state.owner.current === 'other' && (
              <p className="rounded-[12px] bg-gold/30 p-3 font-semibold" role="note">
                {t('letter.switch', { current: state.owner.currentName ?? '', name: state.owner.name })}
              </p>
            )}
            <LetterEnvelope name={state.owner.name} opening={state.opening} onOpen={() => void open()} />
          </div>
        </FlowPage>
      ) : (
        <div className="flex flex-col items-center gap-4 py-16">
          <LogoAnimation variant="loading" />
          <p className="text-lg font-semibold">{t('letter.checking')}</p>
        </div>
      )}
    </AppShell>
  );
}

export const getStaticProps: GetStaticProps = async () => ({
  props: { messages: await loadMessages('de', ['auth']) },
});
