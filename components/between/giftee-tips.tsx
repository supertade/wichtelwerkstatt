import { useTRPC } from '@/lib/client/trpc';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { EditionInput } from './edition-input';
import { TipUsedButton } from './tip-used-button';

/** "Tips from others": what others told your giftee's Santa, named or anonymous. Nothing while there are none. */
export const GifteeTips = ({ input }: { input: EditionInput }) => {
  const t = useTranslations('between.santa');
  const trpc = useTRPC();
  const view = useQuery(trpc.tip.forGiftee.queryOptions(input)).data;

  if (!view || view.tips.length === 0) return null;
  const authorLabel = (tip: (typeof view.tips)[number]) =>
    tip.mine ? t('tip-yours') : tip.author ? t('tip-from', { name: tip.author.name.split(' ')[0] }) : t('tip-anonymous');

  return (
    <section className="flex flex-col gap-3">
      <h3 className="mt-1 font-sans text-[17px] font-black">{t('tips-title')}</h3>
      <ul className="flex flex-col gap-3.5">
        {view.tips.map((tip, index) => (
          <li
            key={tip.id}
            className={cn(
              'flex items-start gap-3 border-(length:--border-width) border-outline py-3.5 pr-3.5 pb-3 pl-4 shadow-md',
              index % 2 === 0 ? '-rotate-[1.2deg] bg-gold' : 'rotate-1 bg-surface',
            )}
          >
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p id={`tip-${tip.id}`} className={cn('font-hand text-2xl leading-[1.15] break-words whitespace-pre-line', tip.used && 'line-through opacity-60')}>
                {tip.text}
              </p>
              <span className={cn('text-[13px] font-black', !tip.author && !tip.mine && 'text-muted')}>{authorLabel(tip)}</span>
            </div>
            {view.canMarkUsed && <TipUsedButton input={input} tipId={tip.id} textId={`tip-${tip.id}`} used={tip.used} />}
          </li>
        ))}
      </ul>
    </section>
  );
};
