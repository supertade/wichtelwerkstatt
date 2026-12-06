import { HomeClosing } from '@/components/home/home-closing';
import { HomeFaq } from '@/components/home/home-faq';
import { HomeGames } from '@/components/home/home-games';
import { HomeHero } from '@/components/home/home-hero';
import { HomeJsonLd } from '@/components/home/home-json-ld';
import { HomeSpotlights } from '@/components/home/home-spotlights';
import { HowItWorks } from '@/components/home/how-it-works';
import { AppShell } from '@/components/shell/app-shell';
import { loadMessages } from '@/messages/load';
import type { GetStaticProps } from 'next';

// Static per locale: no session-dependent markup; the header hydrates the account state.
export default function HomePage() {
  return (
    <AppShell wide>
      <HomeJsonLd />
      <HomeHero />
      <HomeGames />
      <HowItWorks />
      <HomeSpotlights />
      <HomeFaq />
      <HomeClosing />
    </AppShell>
  );
}

// The English twin is pages/en/: only indexable pages have the language in the URL.
export const getStaticProps: GetStaticProps = async () => ({
  props: { locale: 'de', messages: await loadMessages('de', ['home', 'seo']) },
});
