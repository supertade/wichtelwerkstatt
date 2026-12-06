import type { GetServerSideProps } from 'next';

// Old links (emails, bookmarks) from when every page had a language prefix. Pages in
// pages/de/ win over this route. Leading slashes and backslashes are collapsed, so `/de//evil.com`
// can't become a protocol-relative redirect off the site.
export const getServerSideProps: GetServerSideProps = async ({ resolvedUrl }) => ({
  redirect: { destination: `/${resolvedUrl.replace(/^\/de[/\\]+/, '')}`, permanent: true },
});

export default function OldLanguageLink() {
  return null;
}
