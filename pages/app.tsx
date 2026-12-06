import { useRequireSession } from '@/components/auth/use-require-session';
import { EmptyState } from '@/components/dashboard/empty-state';
import { Dashboard } from '@/components/dashboard/dashboard';
import { AppShell } from '@/components/shell/app-shell';
import { LoadFailed } from '@/components/shell/load-failed';
import { buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useTRPC } from '@/lib/client/trpc';
import { loadMessages } from '@/messages/load';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import type { GetStaticProps } from 'next';
import { useTranslations } from 'next-intl';
import Head from 'next/head';
import Link from 'next/link';

export default function AppHomePage() {
  const t = useTranslations('dashboard');
  const user = useRequireSession();
  const trpc = useTRPC();
  const groups = useQuery({ ...trpc.account.groups.queryOptions(), staleTime: 0 });

  return (
    <AppShell app desktop>
      <Head>
        <title>{t('page-title')}</title>
      </Head>
      <div className="flex flex-col gap-[26px] lg:gap-9">
        <div className="flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
          <h1 className="text-[44px] leading-none lg:text-6xl">{user?.name ? t('hi', { name: user.name.split(' ')[0] }) : t('title')}</h1>
          {groups.data && groups.data.length > 0 && (
            <Link
              href="/new"
              className={buttonVariants({
                variant: 'neutral',
                className: 'self-start [--box-radius:14px] shadow-[4px_4px_0_0_var(--color-outline)] lg:h-[54px] lg:self-auto lg:px-6 lg:text-[17px]',
              })}
            >
              <Plus aria-hidden="true" strokeWidth={2.8} />
              {t('start')}
            </Link>
          )}
        </div>
        {groups.isError && user ? (
          <LoadFailed message={t('load-failed')} onRetry={() => void groups.refetch()} />
        ) : !groups.data ? (
          <div data-page-loading className="flex flex-col gap-6">
            <Skeleton className="h-32" />
            <Skeleton className="h-64" />
          </div>
        ) : groups.data.length === 0 ? (
          <EmptyState />
        ) : (
          <Dashboard groups={groups.data} />
        )}
      </div>
    </AppShell>
  );
}

export const getStaticProps: GetStaticProps = async () => ({
  props: { messages: await loadMessages('de', ['dashboard', 'group']) },
});
