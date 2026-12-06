import { knownAppError } from '@/components/group/app-error-code';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useTRPC } from '@/lib/client/trpc';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

/** `wide`: the trigger is a red button (design/wichtelpost-web WebKonto) instead of a link. */
export const DeleteAccountDialog = ({ wide = false }: { wide?: boolean }) => {
  const t = useTranslations('account');
  const trpc = useTRPC();
  const [code, setCode] = useState('');
  const requestCode = useMutation(trpc.account.requestDeletion.mutationOptions());
  const deleteAccount = useMutation(
    trpc.account.delete.mutationOptions({
      onSuccess: () => {
        // A full load to the home page: the session is gone with the account.
        location.assign('/');
      },
    })
  );
  const error = requestCode.error ?? deleteAccount.error;
  const errorCode = knownAppError(error, ['RATE_LIMITED', 'INVALID_CODE', 'INVALID_INPUT']);
  const errorKey = errorCode === 'RATE_LIMITED' ? 'errors.rate-limited' : errorCode === 'INTERNAL' ? 'errors.generic' : 'delete.invalid-code';

  const confirm = (event: FormEvent) => {
    event.preventDefault();
    deleteAccount.mutate({ code });
  };

  return (
    <Dialog>
      <DialogTrigger
        render={
          wide ? (
            <Button variant="danger" className="h-[52px] px-[22px]" />
          ) : (
            <button type="button" className="h-12 self-start px-1 text-left font-black text-red-dark underline underline-offset-2" />
          )
        }
      >
        {t('delete.open')}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('delete.dialog-title')}</DialogTitle>
          <DialogDescription>{t('delete.dialog-description')}</DialogDescription>
        </DialogHeader>
        {requestCode.isSuccess ? (
          <form id="delete-account-form" onSubmit={confirm} className="flex flex-col gap-3">
            <p>{t('key.delete-code', { code: requestCode.data?.code ?? '' })}</p>
            <Field data-invalid={error ? true : undefined}>
              <FieldLabel htmlFor="delete-code">{t('delete.code-label')}</FieldLabel>
              <Input
                id="delete-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                autoFocus
                className="mono max-w-48 text-2xl tracking-[0.3em]"
                value={code}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'delete-code-error' : undefined}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
              />
              {error && <FieldError id="delete-code-error">{t(errorKey)}</FieldError>}
            </Field>
          </form>
        ) : (
          error && <FieldError>{t(errorKey)}</FieldError>
        )}
        <DialogFooter>
          <DialogClose render={<Button variant="neutral" />}>{t('delete.cancel')}</DialogClose>
          {requestCode.isSuccess ? (
            <Button type="submit" form="delete-account-form" variant="danger" disabled={deleteAccount.isPending || code.length !== 6}>
              {t('delete.confirm')}
            </Button>
          ) : (
            <Button variant="danger" onClick={() => requestCode.mutate()} disabled={requestCode.isPending}>
              {t('delete.send-code')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
