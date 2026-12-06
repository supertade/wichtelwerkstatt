import { AccountSettings } from '@/components/account/account-settings';
import { useRequireSession } from '@/components/auth/use-require-session';
import { AppShell } from '@/components/shell/app-shell';
import { LoadFailed } from '@/components/shell/load-failed';
import { Skeleton } from '@/components/ui/skeleton';
import { WebPageTitle } from '@/components/ui/web-panel';
import { useTRPC } from '@/lib/client/trpc';
import { loadMessages } from '@/messages/load';
import { useQuery } from '@tanstack/react-query';
import type { GetStaticProps } from 'next';
import { useTranslations } from 'next-intl';
import Head from 'next/head';

export default function AccountPage() {
  const t = useTranslations('account');
  const user = useRequireSession();
  const me = useQuery(useTRPC().account.get.queryOptions());

  return (
    <AppShell app desktop>
      <Head>
        <title>{t('page-title')}</title>
      </Head>
      <div className="flex flex-col gap-[22px] lg:gap-[30px] lg:pb-4">
        <h1 className="text-[44px] leading-none lg:hidden">{t('title')}</h1>
        <div className="hidden lg:block">
          <WebPageTitle title={t('title')} note={t('title-note')} />
        </div>
        {me.data ? (
          <AccountSettings me={me.data} />
        ) : me.isError && user ? (
          <LoadFailed message={t('errors.generic')} onRetry={() => void me.refetch()} />
        ) : (
          <div data-page-loading className="flex flex-col gap-8">
            <Skeleton className="h-64" />
            <Skeleton className="h-40" />
          </div>
        )}
      </div>
    </AppShell>
  );
}

export const getStaticProps: GetStaticProps = async () => ({
  props: { messages: await loadMessages('en', ['account', 'auth']) },
});
