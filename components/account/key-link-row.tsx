import { KeyLinkCard } from '@/components/key/key-link-card';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { SettingsRow } from '@/components/ui/settings-group';
import { WebRow } from '@/components/ui/web-panel';
import { useTRPC } from '@/lib/client/trpc';
import { useMutation } from '@tanstack/react-query';
import { Link2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

/** Key accounts only: a new key link for another device; the old link stops working (lib/key.ts). */
export const KeyLinkRow = ({ wide = false }: { wide?: boolean }) => {
  const t = useTranslations('account.key');
  const trpc = useTRPC();
  const newKey = useMutation(trpc.account.newKey.mutationOptions());
  const below = newKey.data ? <KeyLinkCard value={newKey.data.key} /> : newKey.isError && <FieldError>{t('failed')}</FieldError>;

  if (wide) {
    return (
      <div className="flex flex-col gap-4 pb-5 [&>div:first-child]:pb-0">
        <WebRow
          title={t('title')}
          description={t('description-wide')}
          action={
            !newKey.data && (
              <Button variant="neutral" className="h-[52px] [&_svg]:size-[18px]" disabled={newKey.isPending} onClick={() => newKey.mutate()}>
                <Link2 aria-hidden="true" strokeWidth={2.2} />
                {t('new')}
              </Button>
            )
          }
        />
        {below}
      </div>
    );
  }

  return (
    <SettingsRow
      label={t('title')}
      description={t('description')}
      below={below}
    >
      {!newKey.data && (
        <Button variant="neutral" disabled={newKey.isPending} onClick={() => newKey.mutate()}>
          {t('new')}
        </Button>
      )}
    </SettingsRow>
  );
};
