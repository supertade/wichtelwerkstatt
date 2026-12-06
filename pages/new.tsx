import { CreateFlow } from '@/components/create/create-flow';
import { AppShell } from '@/components/shell/app-shell';
import { LogoLink } from '@/components/shell/logo-link';
import { buttonVariants } from '@/components/ui/button';
import { X } from 'lucide-react';
import Link from 'next/link';
import { useCurrentUser } from '@/lib/client/session';
import { loadMessages } from '@/messages/load';
import type { GetStaticProps } from 'next';
import { useTranslations } from 'next-intl';
import Head from 'next/head';

const CreateBar = ({ home }: { home: string }) => {
  const t = useTranslations('create');
  return (
    <>
      <LogoLink href={home} />
      <Link href={home} aria-label={t('close')} className={buttonVariants({ variant: 'neutral', size: 'icon', className: 'size-12' })}>
        <X aria-hidden="true" strokeWidth={2.6} />
      </Link>
    </>
  );
};

export default function NewSecretSantaPage() {
  const t = useTranslations('create');
  // Starting a group doesn't need an account. Like design/wichtelpost, the page is a focused flow for everyone: a close
  // button instead of the navigation, and the footer.
  const user = useCurrentUser();
  return (
    <AppShell bar={<CreateBar home={user ? '/app' : '/'} />}>
      <Head>
        <title>{`${t('page-title')} · Wichtelpost`}</title>
      </Head>
      <CreateFlow />
    </AppShell>
  );
}

export const getStaticProps: GetStaticProps = async () => ({
  props: { messages: await loadMessages('en', ['create', 'join', 'group', 'auth']) },
});
