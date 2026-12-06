import { WichtelHat } from '@/components/post-art';
import { useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { useTranslations } from 'next-intl';

/**
 * The key link as a sealed letter (pages/k.tsx): addressed to the key's owner, opened by a tap on the seal. Opening
 * lifts the flap and pulls the letter out; with reduced motion it just opens.
 */
export const LetterEnvelope = ({
  name,
  opening,
  onOpen,
}: {
  name: string;
  opening: boolean;
  onOpen: () => void;
}) => {
  const t = useTranslations('auth.letter');
  const reduced = useReducedMotion();
  const duration = reduced ? 0 : 0.45;

  return (
    <div className="mx-auto w-full max-w-md [perspective:900px]">
      <div className="airmail relative rounded-[18px] border-[3px] border-outline p-3 shadow-lg [--airmail:12px]">
        <div className="relative overflow-hidden rounded-[10px] border-2 border-outline bg-surface px-6 pt-8 pb-24">
          <div className="stamp absolute top-4 right-4 rotate-[5deg] p-1.5 [--stamp-hole:var(--color-surface)]">
            <div className="flex h-[62px] w-[52px] items-center justify-center border-2 border-outline bg-primary">
              <WichtelHat hat="#1E6B4A" className="size-9" />
            </div>
          </div>
          <p className="text-xs font-black tracking-[0.16em] text-muted uppercase">{t('to')}</p>
          <p className="mt-1 max-w-[75%] font-hand text-5xl leading-tight break-words" data-testid="letter-name">
            {name}
          </p>
          <div className="mt-3 w-3/4 border-b-[3px] border-dashed border-outline/30" />
          <div className="mt-6 w-1/2 border-b-[3px] border-dashed border-outline/30" />

          <m.div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-20 origin-bottom bg-page [clip-path:polygon(0_100%,50%_0,100%_100%)]"
            animate={opening ? { rotateX: 180, opacity: 0 } : { rotateX: 0, opacity: 1 }}
            transition={{ duration }}
          />
        </div>
        {/* Positioned by the wrapper: motion owns the button's transform. */}
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2">
          <m.button
            type="button"
            onClick={onOpen}
            disabled={opening}
            aria-label={t('open')}
            className="grid size-[76px] place-items-center rounded-full border-[3px] border-outline bg-primary shadow-md outline-offset-4 disabled:cursor-progress"
            whileHover={opening || reduced ? undefined : { scale: 1.06 }}
            animate={opening ? { scale: [1, 1.25, 0], rotate: [0, -12, 0] } : { scale: 1 }}
            transition={{ duration }}
          >
            <WichtelHat hat="#FFF8EC" className="size-11" />
          </m.button>
        </div>
      </div>
    </div>
  );
};
