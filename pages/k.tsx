import { AuthCard } from '@/components/auth/auth-card';
import { SignInFlow } from '@/components/auth/sign-in-flow';
import { LogoAnimation } from '@/components/logo-animation/logo-animation';
import { AppShell } from '@/components/shell/app-shell';
import { keySignIn } from '@/lib/client/key';
import { keyFromLink } from '@/lib/key';
import { loadMessages } from '@/messages/load';
import type { GetStaticProps } from 'next';
import { useTranslations } from 'next-intl';
import Head from 'next/head';
import { useEffect, useRef, useState } from 'react';

/**
 * Where a key link lands (lib/key.ts). The key sits in the fragment, which never reaches the server or its logs;
 * it's posted, then removed from the address bar so it doesn't linger in history.
 */
export default function KeyPage() {
  const t = useTranslations('auth');
  const started = useRef(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const key = keyFromLink(location.hash);
    history.replaceState(history.state, '', location.pathname);
    if (!key) return setFailed(true);
    void keySignIn(key).then((ok) => {
      // A full load, so every page starts from the new session.
      if (ok) location.replace('/app');
      else setFailed(true);
    });
  }, []);

  return (
    <AppShell>
      <Head>
        <title>{t('key.sign-in-title')}</title>
        <meta name="referrer" content="no-referrer" />
      </Head>
      {failed ? (
        <AuthCard title={t('key.sign-in-title')} intro={t('key.invalid')}>
          <SignInFlow redirect="/app" />
        </AuthCard>
      ) : (
        <div className="flex flex-col items-center gap-4 py-16">
          <LogoAnimation variant="loading" />
          <p className="text-lg font-semibold">{t('key.signing-in')}</p>
        </div>
      )}
    </AppShell>
  );
}

export const getStaticProps: GetStaticProps = async () => ({
  props: { messages: await loadMessages('en', ['auth']) },
});
