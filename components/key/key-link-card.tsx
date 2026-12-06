import { Button } from '@/components/ui/button';
import { IconCardTitle } from '@/components/ui/icon-card-title';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { keyLink } from '@/lib/key';
import { KeyRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

type KeyLinkCardProps = {
  value: string;
  /** Without it the card stands alone (account settings). */
  onContinue?: () => void;
};

/** The personal key link, shown once: copy it, share it to yourself, then go on. */
export const KeyLinkCard = ({ value, onContinue }: KeyLinkCardProps) => {
  const t = useTranslations('auth.key');
  const [link, setLink] = useState('');
  const [saved, setSaved] = useState(false);
  // The origin is only known in the browser.
  useEffect(() => setLink(keyLink(location.origin, value)), [value]);

  const copy = () =>
    navigator.clipboard.writeText(link).then(
      () => {
        setSaved(true);
        toast.add({ title: t('copied'), type: 'success' });
      },
      () => toast.add({ title: t('copy-failed'), type: 'error' })
    );
  const share = () =>
    navigator.share({ title: t('share-title'), url: link }).then(
      () => setSaved(true),
      () => undefined
    );

  return (
    <div className="flex flex-col gap-4">
      <IconCardTitle icon={KeyRound} tone="yellow">
        {t('title')}
      </IconCardTitle>
      <p>{t('intro')}</p>
      <Input readOnly value={link} aria-label={t('label')} className="mono text-sm" onFocus={(event) => event.target.select()} />
      <div className="flex flex-col gap-3 xs:flex-row">
        <Button type="button" size="lg" onClick={() => void copy()}>
          {t('copy')}
        </Button>
        {typeof navigator !== 'undefined' && 'share' in navigator && (
          <Button type="button" size="lg" variant="neutral" onClick={() => void share()}>
            {t('share')}
          </Button>
        )}
      </div>
      <p className="text-sm text-muted">{t('warning')}</p>
      {onContinue && (
        <Button type="button" size="lg" variant={saved ? 'default' : 'neutral'} className="self-start" onClick={onContinue}>
          {saved ? t('continue') : t('continue-unsaved')}
        </Button>
      )}
    </div>
  );
};
