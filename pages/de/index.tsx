import { loadMessages } from '@/messages/load';
import type { GetStaticProps } from 'next';

export { default } from '../index';

export const getStaticProps: GetStaticProps = async () => ({
  props: { locale: 'de', messages: await loadMessages('de', ['home', 'seo']) },
});
