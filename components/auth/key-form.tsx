import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { keySignIn, type KeyFailure } from '@/lib/client/key';
import { keyFromLink } from '@/lib/key';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

/** Paste the saved key link (or the bare key) to sign in on this device. */
export const KeyForm = ({ onSignedIn }: { onSignedIn: () => void }) => {
  const t = useTranslations('auth.key');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<KeyFailure | null>(null);
  const invalid = failed !== null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const key = keyFromLink(value);
    setFailed(null);
    if (!key) return setFailed('invalid');
    setBusy(true);
    const result = await keySignIn(key);
    setBusy(false);
    if (result) setFailed(result);
    else onSignedIn();
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
      <Field data-invalid={invalid ? 'true' : undefined}>
        <FieldLabel htmlFor="key-link">{t('label')}</FieldLabel>
        <Input
          id="key-link"
          required
          autoComplete="off"
          spellCheck={false}
          className="mono"
          value={value}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? 'key-link-error' : 'key-link-hint'}
          onChange={(event) => setValue(event.target.value)}
        />
        {invalid ? (
          <FieldError id="key-link-error">{t(failed)}</FieldError>
        ) : (
          <p id="key-link-hint" className="text-sm text-muted">
            {t('lost')}
          </p>
        )}
      </Field>
      <Button type="submit" size="lg" className="self-start" disabled={busy}>
        {t('sign-in-submit')}
      </Button>
    </form>
  );
};
