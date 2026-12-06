import { useCurrentUser } from '@/lib/client/session';
import { useLocale } from 'next-intl';
import { AppHeader } from './app-header';
import { LogoLink } from './logo-link';
import { MainNav } from './main-nav';
import { localePath } from './public-pages';

export const Header = () => {
  const user = useCurrentUser();
  const locale = useLocale();

  return (
    <AppHeader>
      <LogoLink href={localePath('/', locale)} large />
      <MainNav user={user} />
    </AppHeader>
  );
};
