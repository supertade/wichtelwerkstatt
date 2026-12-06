import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { toast } from '@/components/ui/toast';
import { withTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { Check, Copy, QrCode, Share2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useSyncExternalStore, type ReactElement } from 'react';
import { JoinQrCode } from './join-qr-code';
import { joinUrl } from './join-url';

type SharePanelProps = { slug: string; token: string; groupName: string; primary?: boolean; wide?: boolean };

const segment = 'h-auto min-h-11 shrink-0 border-0 border-l-2 border-outline';
const subscribeNever = () => () => {};

/**
 * The join link as one row with Copy, QR (in a popover) and Share (where the browser can) attached.
 * `primary`: copying is the screen's main action, so Copy is filled and says what it does. `wide`: separate buttons
 * beside the link, as in design/wichtelpost-web WebEinstellungen.
 */
export const SharePanel = ({ slug, token, groupName, primary = false, wide = false }: SharePanelProps) => {
  const t = useTranslations('group.share');
  // No share button on the server and first render, so hydration matches.
  const canShare = useSyncExternalStore(subscribeNever, () => typeof navigator.share === 'function', () => false);
  const [copied, setCopied] = useState(false);
  const url = joinUrl(slug, token);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = () =>
    navigator.clipboard.writeText(url).then(
      () => {
        setCopied(true);
        toast.add({ title: t('copied'), type: 'success' });
      },
      () => toast.add({ title: t('copy-failed'), type: 'error' })
    );

  const share = () =>
    navigator.share({ title: groupName, text: t('share-text', { group: groupName }), url }).catch(() => {});

  const CopyIcon = copied ? Check : Copy;
  const qr = (trigger: ReactElement) => (
    <Popover>
      {withTooltip(t('show-qr'), <PopoverTrigger render={trigger}><QrCode aria-hidden="true" /></PopoverTrigger>)}
      <PopoverContent align="end" aria-label={t('qr-label', { group: groupName })} className="w-auto">
        <JoinQrCode url={url} label={t('qr-label', { group: groupName })} />
      </PopoverContent>
    </Popover>
  );

  if (wide) {
    const square = 'size-[54px] px-0 [&_svg]:size-[22px]';
    return (
      <div className="flex flex-wrap gap-2.5">
        <label htmlFor="join-link" className="sr-only">
          {t('link-label')}
        </label>
        <Input
          id="join-link"
          readOnly
          value={url.replace(/^https?:\/\//, '')}
          onFocus={(event) => event.target.select()}
          className="h-[54px] min-w-0 flex-[1_1_280px] truncate rounded-xl border-(length:--border-width) border-outline px-4 text-[16px] font-extrabold"
        />
        <Button variant="green" className="h-[54px] px-[18px] text-[15px] [&_svg]:size-[18px]" onClick={copy}>
          <CopyIcon aria-hidden="true" />
          {t('copy')}
        </Button>
        {qr(<Button variant="neutral" aria-label={t('show-qr')} className={square} />)}
        {canShare &&
          withTooltip(
            t('share'),
            <Button variant="neutral" aria-label={t('share')} className={square} onClick={share}>
              <Share2 aria-hidden="true" />
            </Button>
          )}
      </div>
    );
  }

  return (
    <div className="flex items-stretch bg-surface bordered shadow-md">
      <label htmlFor="join-link" className="sr-only">
        {t('link-label')}
      </label>
      <Input id="join-link" readOnly value={url} onFocus={(event) => event.target.select()} className="mono h-auto min-h-11 flex-1 truncate border-0 text-sm" />
      {primary ? (
        <Button variant="ghost" onClick={copy} className={cn(segment, 'bg-primary text-white hover:bg-primary')}>
          <CopyIcon aria-hidden="true" />
          {t('copy')}
        </Button>
      ) : (
        withTooltip(
          t('copy'),
          <Button variant="ghost" size="icon" onClick={copy} className={segment}>
            <CopyIcon aria-hidden="true" />
          </Button>
        )
      )}
      {qr(<Button variant="ghost" size="icon" className={segment} />)}
      {canShare &&
        withTooltip(
          t('share'),
          <Button variant="ghost" size="icon" onClick={share} className={segment}>
            <Share2 aria-hidden="true" />
          </Button>
        )}
    </div>
  );
};
