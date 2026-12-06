import { JoinQrCode } from '@/components/group/join-qr-code';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { pairClaim, pairStart, type PairCode } from '@/lib/client/pair';
import { PAIR_POLL_MS, pairLink } from '@/lib/pairing';
import { Smartphone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { PairMotifIcon, usePairMotifName } from './pair-motif';

type State = { step: 'idle' } | { step: 'starting' } | { step: 'showing'; code: PairCode } | { step: 'gone' } | { step: 'failed' };

const secondsLeft = (expiresAt: string) => Math.max(0, Math.round((Date.parse(expiresAt) - Date.now()) / 1000));
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/**
 * Airmail pairing on the signed-out device (lib/pairing.ts): a QR code as a stamp and a motif; a phone that is signed
 * in scans the code and picks the same motif. Polls until the phone said yes, then this device is signed in too.
 */
export const PairPanel = ({ onSignedIn }: { onSignedIn: () => void }) => {
  const t = useTranslations('auth.pair');
  const motifName = usePairMotifName();
  const [state, setState] = useState<State>({ step: 'idle' });
  const [left, setLeft] = useState(0);
  const panel = useRef<HTMLElement>(null);

  const start = () => {
    setState({ step: 'starting' });
    pairStart().then(
      (code) => setState({ step: 'showing', code }),
      () => setState({ step: 'failed' })
    );
  };

  const code = state.step === 'showing' ? state.code : null;
  useEffect(() => {
    if (!code) return;
    // On a laptop the panel opens below the fold.
    panel.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    let stopped = false;
    const tick = async () => {
      setLeft(secondsLeft(code.expiresAt));
      const status = await pairClaim(code);
      if (stopped) return;
      if (status === 'done') {
        stopped = true;
        onSignedIn();
      } else if (status === 'gone' || secondsLeft(code.expiresAt) === 0) {
        stopped = true;
        setState({ step: 'gone' });
      }
    };
    void tick();
    const timer = setInterval(() => void tick(), PAIR_POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
    // `onSignedIn` is a fresh closure every render; the code alone decides when to poll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  if (!code) {
    return (
      <div className="flex flex-col gap-2">
        {state.step === 'gone' && <p className="text-sm text-muted">{t('gone')}</p>}
        <Button type="button" variant="green" onClick={start} disabled={state.step === 'starting'}>
          <Smartphone aria-hidden="true" />
          {state.step === 'gone' ? t('again') : t('start')}
        </Button>
        {state.step === 'failed' && <FieldError>{t('failed')}</FieldError>}
      </div>
    );
  }

  const link = pairLink(location.origin, code.id);
  return (
    <section ref={panel} aria-labelledby="pair-title" className="flex flex-col gap-4 rounded-[14px] border-2 border-dashed border-outline/40 p-4">
      <h2 id="pair-title" className="font-heading text-xl">
        {t('title')}
      </h2>
      <p className="text-sm">{t('scan')}</p>
      <div className="flex flex-wrap items-center justify-center gap-6">
        <div className="stamp -rotate-2 p-2 [--stamp-hole:var(--color-surface)]" data-pair-link={link}>
          <JoinQrCode url={link} label={t('qr-label')} className="size-48 shadow-none" />
        </div>
        <div className="flex flex-col items-center gap-2 text-center" aria-live="polite">
          <span className="text-sm font-bold text-muted">{t('tap')}</span>
          <span className="grid size-24 rotate-[-8deg] place-items-center rounded-full border-[3px] border-primary text-primary">
            <PairMotifIcon motif={code.motif} className="size-12" />
          </span>
          <span className="font-hand text-3xl leading-none" data-testid="pair-motif">
            {motifName(code.motif)}
          </span>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 text-sm text-muted">
        <span>
          {t('waiting')} {t('expires', { time: clock(left) })}
        </span>
        <Button type="button" variant="ghost" size="sm" onClick={() => setState({ step: 'idle' })}>
          {t('cancel')}
        </Button>
      </div>
    </section>
  );
};
