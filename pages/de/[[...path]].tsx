import type { GetServerSideProps } from 'next';

// German used to live under /de; now it's the default without a prefix (pages/en/ holds English). Old links
// keep working. Leading slashes and backslashes are collapsed, so `/de//evil.com` can't become a
// protocol-relative redirect off the site.
export const getServerSideProps: GetServerSideProps = async ({ resolvedUrl }) => ({
  redirect: { destination: `/${resolvedUrl.replace(/^\/de(?:[/\\]+|(?=\?)|$)/, '')}`, permanent: true },
});

export default function OldGermanLink() {
  return null;
}
