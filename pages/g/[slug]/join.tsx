import { JoinFlow } from '@/components/join/join-flow';
import { JoinMeta } from '@/components/join/join-meta';
import { JoinUnavailable } from '@/components/join/join-unavailable';
import { AppShell } from '@/components/shell/app-shell';
import { getAuth } from '@/lib/server/auth';
import { getDb } from '@/lib/server/db';
import { requireEnv } from '@/lib/server/env';
import { preferredLocale } from '@/lib/server/locale';
import { currentEdition } from '@/lib/server/membership';
import { findGroupByJoinLink, joinLinkPreview, type JoinPreview } from '@/lib/server/join-preview';
import { loadMessages } from '@/messages/load';
import { fromNodeHeaders } from 'better-auth/node';
import type { GetServerSideProps } from 'next';

type JoinPageProps = {
  slug: string;
  /** `?token=`: the group link. */
  token: string | null;
  preview: JoinPreview | null;
  origin: string;
};

// The only server-rendered private page: chat apps read the preview meta without running JS.
export default function JoinPage({ slug, token, preview, origin }: JoinPageProps) {
  return (
    <AppShell>
      <JoinMeta preview={preview} origin={origin} />
      {!token || !preview ? (
        <JoinUnavailable kind="link" />
      ) : (
        <JoinFlow slug={slug} token={token} preview={preview} />
      )}
    </AppShell>
  );
}

const asString = (value: unknown) => (typeof value === 'string' ? value : null);

export const getServerSideProps: GetServerSideProps<JoinPageProps> = async ({ params, query, req, res }) => {
  const slug = asString(params?.slug) ?? '';
  const token = asString(query.token);
  const [db, session] = await Promise.all([getDb(), getAuth().api.getSession({ headers: fromNodeHeaders(req.headers) })]);
  // Members coming back through the join link: straight to the group.
  const isMember = async (userId: string) =>
    (await db.groups.countDocuments({ slug, deletedAt: { $exists: false }, members: { $elemMatch: { userId, status: 'joined' } } }, { limit: 1 })) > 0;
  if (session && (await isMember(session.user.id))) {
    return { redirect: { destination: `/g/${slug}`, permanent: false } };
  }
  const group = token ? await findGroupByJoinLink(db, slug, token) : null;
  const preview = group ? joinLinkPreview(group) : null;
  const edition = group ? await currentEdition(db, group._id) : null;
  const upcoming = edition?.status === 'done' ? null : edition;
  // Chat apps fetch the preview without our cookie and maybe without a language: the group's then.
  const headers = new Headers({ cookie: req.headers.cookie ?? '', 'accept-language': req.headers['accept-language'] ?? '' });
  const locale = preferredLocale(headers, group?.locale);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  return {
    props: {
      slug,
      token,
      preview: preview && {
        ...preview,
        giftDay: upcoming?.giftDay?.date ?? null,
        budget: upcoming?.budget ?? null,
        kind: upcoming?.kind ?? 'secretSanta',
      },
      origin: new URL(requireEnv('BETTER_AUTH_URL')).origin,
      locale,
      messages: await loadMessages(locale, ['join', 'group', 'auth']),
    },
  };
};
