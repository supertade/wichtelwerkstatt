import { appErrorCode } from '@/components/group/app-error-code';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { authClient } from '@/lib/client/auth';
import { useTRPC } from '@/lib/client/trpc';
import { cn } from '@/lib/utils';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

/** `wide`: input and button on one line with a hint below, as in design/wichtelpost-web WebKonto. */
export const NameForm = ({ name, email, wide = false }: { name: string; email: string | null; wide?: boolean }) => {
  const t = useTranslations('account');
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [value, setValue] = useState(name);
  const setName = useMutation(
    trpc.account.setName.mutationOptions({
      onSuccess: async ({ kept }) => {
        toast.add({
          title: t('profile.saved'),
          description: kept.length > 0 ? t('profile.name-kept', { groups: kept.join(', ') }) : undefined,
        });
        authClient.$store.notify('$sessionSignal');
        await queryClient.invalidateQueries({ queryKey: trpc.account.get.queryKey() });
      },
    })
  );
  const invalid = appErrorCode(setName.error) === 'INVALID_INPUT';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setName.mutate({ name: value });
  };

  const error = setName.error && (
    <FieldError id="account-name-error">{invalid ? t('profile.invalid') : t('errors.generic')}</FieldError>
  );
  const input = (
    <Input
      id="account-name"
      name="name"
      autoComplete="name"
      required
      maxLength={50}
      value={value}
      className={cn('h-[54px] border-(length:--border-width) border-outline text-[17px]', wide && 'flex-[1_1_280px] rounded-xl px-4')}
      aria-invalid={invalid || undefined}
      aria-describedby={[wide && 'account-name-hint', setName.error && 'account-name-error'].filter(Boolean).join(' ') || undefined}
      onChange={(event) => setValue(event.target.value)}
    />
  );
  const save = (
    <Button type="submit" variant="green" className={wide ? 'h-[54px] px-[26px] text-[17px]' : 'h-[50px] self-start px-[22px]'} disabled={setName.isPending}>
      {t('profile.save')}
    </Button>
  );

  if (wide) {
    return (
      <form onSubmit={submit}>
        <Field data-invalid={invalid || undefined} className="gap-2">
          <FieldLabel htmlFor="account-name" className="text-[17px] font-black">
            {t('profile.name-label')}
          </FieldLabel>
          <div className="flex flex-wrap gap-3">
            {input}
            {save}
          </div>
          <span id="account-name-hint" className="text-[14px] font-bold text-muted">
            {t('profile.name-hint')}
          </span>
          {error}
        </Field>
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field data-invalid={invalid || undefined}>
        <FieldLabel htmlFor="account-name" className="text-base font-black">
          {t('profile.name-label')}
        </FieldLabel>
        {input}
        {error}
      </Field>
      {email && (
        <Field>
          <FieldLabel htmlFor="account-email">{t('profile.email-label')}</FieldLabel>
          <Input id="account-email" type="email" value={email} readOnly disabled />
        </Field>
      )}
      {save}
    </form>
  );
};
