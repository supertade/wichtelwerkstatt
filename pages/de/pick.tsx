import { loadMessages } from '@/messages/load';
import type { GetStaticProps } from 'next';

export { default } from '../pick';

export const getStaticProps: GetStaticProps = async () => ({
  props: { locale: 'de', messages: await loadMessages('de', ['pick', 'seo']) },
});
