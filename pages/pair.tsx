import { PairMotifIcon, usePairMotifName } from '@/components/auth/pair-motif';
import { AppShell } from '@/components/shell/app-shell';
import { FlowPage } from '@/components/shell/flow-page';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { FieldError } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { authClient } from '@/lib/client/auth';
import { useTRPC } from '@/lib/client/trpc';
import { pairIdFromLink, type PairMotif } from '@/lib/pairing';
import { loadMessages } from '@/messages/load';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import type { GetStaticProps } from 'next';
import { useTranslations } from 'next-intl';
import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useState } from 'react';

/**
 * Where a scanned pairing code lands (lib/pairing.ts), on the phone that is already signed in. The id sits in the
 * fragment, so it never reaches the server's logs; it's read once and removed from the address bar.
 */
export default function PairPage() {
  const t = useTranslations('auth.pair');
  const session = authClient.useSession();
  const [id, setId] = useState<string | null | undefined>(undefined);

  // Also on hashchange: a second scan while this page is still open only changes the fragment, no reload.
  useEffect(() => {
    const read = () => {
      const hash = location.hash;
      if (hash) history.replaceState(history.state, '', location.pathname);
      // No fragment keeps what was read before (effects run twice in dev, the first run already removed it).
      setId((current) => (hash ? pairIdFromLink(hash) : (current ?? null)));
    };
    read();
    addEventListener('hashchange', read);
    return () => removeEventListener('hashchange', read);
  }, []);

  const name = session.data?.user.name ?? '';
  let body;
  if (id === undefined || session.isPending) body = <Skeleton className="h-64" />;
  else if (!id) body = <Note text={t('invalid')} />;
  else if (!session.data) body = <Note text={t('signed-out')} action />;
  else body = <Approve key={id} id={id} name={name} />;

  return (
    <AppShell>
      <Head>
        <title>{t('page-title')}</title>
        <meta name="referrer" content="no-referrer" />
      </Head>
      <FlowPage title={t('approve-title')}>{body}</FlowPage>
    </AppShell>
  );
}

const Note = ({ text, action }: { text: string; action?: boolean }) => {
  const t = useTranslations('auth.pair');
  return (
    <Card>
      <CardContent className="flex flex-col gap-4 text-lg">
        <p>{text}</p>
        {action && (
          <Link href="/auth/sign-in" className={buttonVariants({ variant: 'neutral', className: 'self-start' })}>
            {t('to-sign-in')}
          </Link>
        )}
      </CardContent>
    </Card>
  );
};

const Approve = ({ id, name }: { id: string; name: string }) => {
  const t = useTranslations('auth.pair');
  const motifName = usePairMotifName();
  const trpc = useTRPC();
  const preview = useQuery({ ...trpc.account.pairPreview.queryOptions({ id }), retry: false, staleTime: Infinity });
  const approve = useMutation(trpc.account.pairApprove.mutationOptions());

  const result = approve.data?.result;
  if (result === 'approved') return <Note text={t('approved', { name })} />;
  if (result === 'rejected') return <Note text={t('rejected')} />;
  if (result || preview.isError) return <Note text={t('expired')} />;
  if (!preview.data) return <Skeleton className="h-64" />;

  const { device, choices } = preview.data;
  return (
    <Card>
      <CardContent className="flex flex-col gap-5">
        <p className="text-lg">{device ? t('approve-intro', { device, name }) : t('approve-intro-unknown', { name })}</p>
        <p className="flex items-start gap-2 rounded-[12px] bg-primary-muted p-3 text-sm font-semibold">
          <ShieldAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
          {t('warning')}
        </p>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 font-heading text-xl">{t('pick')}</legend>
          <div className="grid grid-cols-2 gap-3">
            {choices.map((motif: PairMotif) => (
              <Button
                key={motif}
                type="button"
                variant="neutral"
                className="h-auto flex-col gap-2 py-4 [&_svg]:size-9"
                disabled={approve.isPending}
                onClick={() => approve.mutate({ id, motif })}
              >
                <PairMotifIcon motif={motif} />
                <span className="font-hand text-2xl leading-none">{motifName(motif)}</span>
              </Button>
            ))}
          </div>
        </fieldset>
        {approve.isError && <FieldError>{t('failed')}</FieldError>}
      </CardContent>
    </Card>
  );
};

export const getStaticProps: GetStaticProps = async () => ({
  props: { messages: await loadMessages('de', ['auth']) },
});
