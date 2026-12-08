import { GroupHome } from '@/components/group/group-home';
import { AppShell } from '@/components/shell/app-shell';
import { useTRPC } from '@/lib/client/trpc';
import { loadMessages } from '@/messages/load';
import { useQuery } from '@tanstack/react-query';
import type { GetStaticPaths, GetStaticProps } from 'next';
import Head from 'next/head';
import { useRouter } from 'next/router';

export default function GroupPage() {
  const slug = String(useRouter().query.slug ?? '');
  // Read from the cache GroupHome fills: no request of its own.
  const group = useQuery({ ...useTRPC().group.get.queryOptions({ groupSlug: slug }), enabled: false });
  return (
    <AppShell app desktop>
      <Head>
        {/* Without a name yet just the brand: the title read out after navigating comes before the page's language. */}
        <title>{group.data ? `${group.data.name} · Wichtelpost` : 'Wichtelpost'}</title>
      </Head>
      <GroupHome key={slug} slug={slug} />
    </AppShell>
  );
}

// One static shell per slug, built on first request; the data loads on the client.
// No database here, so the server never reveals which slugs exist.
export const getStaticPaths: GetStaticPaths = async () => ({ paths: [], fallback: 'blocking' });

export const getStaticProps: GetStaticProps = async () => ({
  props: { messages: await loadMessages('de', ['group', 'wishlist', 'between', 'draw', 'giftday', 'manage', 'guess', 'account']) },
});
