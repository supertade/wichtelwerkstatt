import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { authClient } from '@/lib/client/auth';
import { useTranslations } from 'next-intl';

/** `wide`: outlined in red (design/wichtelpost-web WebKonto). */
export const SignOutEverywhere = ({ wide = false }: { wide?: boolean }) => {
  const t = useTranslations('account');

  const signOutEverywhere = async () => {
    const { error } = await authClient.revokeSessions();
    if (error) return toast.add({ title: t('errors.generic'), type: 'error' });
    await authClient.signOut();
    // A full load, so this page's own sign-in redirect doesn't race the navigation.
    location.assign('/');
  };

  return (
    <Button
      variant="neutral"
      className={wide ? 'h-[52px] border-red-dark text-red-dark shadow-none!' : 'self-start'}
      onClick={signOutEverywhere}
    >
      {t('sessions.sign-out-everywhere')}
    </Button>
  );
};
