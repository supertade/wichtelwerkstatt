import { loadMessages } from '@/messages/load';
import type { GetStaticProps } from 'next';

import { ownerContact } from '../privacy';

export { default } from '../privacy';

export const getStaticProps: GetStaticProps = async () => ({
  props: { locale: 'en', messages: await loadMessages('en', ['privacy', 'seo']), owner: ownerContact() },
});
