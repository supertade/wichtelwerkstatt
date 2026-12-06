import { WichtelHat } from '@/components/post-art';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/toast';
import { authClient, throwAuthError } from '@/lib/client/auth';
import { useMutation } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PasskeyItem } from './passkey-item';

/** `wide`: the empty state as a dashed box with a hat and the add button inside (design/wichtelpost-web WebKonto). */
export const PasskeyList = ({ email, wide = false }: { email: string; wide?: boolean }) => {
  const t = useTranslations('account');
  const passkeys = authClient.useListPasskeys();
  const add = useMutation({
    // The name is what the device's passkey picker shows; it can be renamed here afterwards.
    mutationFn: () => throwAuthError(authClient.passkey.addPasskey({ name: email })),
    onSuccess: () => toast.add({ title: t('passkeys.added') }),
    onError: () => toast.add({ title: t('passkeys.add-failed'), type: 'error' }),
  });

  if (wide) {
    const addButton = (
      <Button variant="green" className="h-[52px] [&_svg]:size-[18px]" onClick={() => add.mutate()} disabled={add.isPending}>
        <Plus aria-hidden="true" strokeWidth={2.8} />
        {t('passkeys.add')}
      </Button>
    );
    if (passkeys.isPending) return <Skeleton className="h-[92px] rounded-xl" />;
    if (passkeys.data?.length) {
      return (
        <>
          <ul className="flex flex-col gap-3">
            {passkeys.data.map((passkey) => (
              <PasskeyItem key={passkey.id} passkey={passkey} />
            ))}
          </ul>
          <div>{addButton}</div>
        </>
      );
    }
    return (
      <div className="flex flex-wrap items-center gap-x-5 gap-y-4 rounded-xl border-(length:--border-width) border-dashed border-line px-[18px] py-4">
        <WichtelHat hat="#1E6B4A" aria-hidden="true" className="size-14 flex-none -rotate-8" />
        <div className="flex flex-[1_1_240px] flex-col">
          <span className="font-hand text-[28px] leading-[1.05] font-bold">{t('passkeys.empty')}</span>
          <span className="text-[14px] font-bold text-muted">{t('passkeys.empty-hint')}</span>
        </div>
        {addButton}
      </div>
    );
  }

  return (
    <>
      {passkeys.isPending ? (
        <Skeleton className="h-16" />
      ) : passkeys.data?.length ? (
        <ul className="flex flex-col gap-3">
          {passkeys.data.map((passkey) => (
            <PasskeyItem key={passkey.id} passkey={passkey} />
          ))}
        </ul>
      ) : (
        <p className="text-muted">{t('passkeys.empty')}</p>
      )}
      <Button variant="neutral" className="self-start" onClick={() => add.mutate()} disabled={add.isPending}>
        {t('passkeys.add')}
      </Button>
    </>
  );
};
