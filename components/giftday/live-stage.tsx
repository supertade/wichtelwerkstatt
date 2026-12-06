import { useRequireSession } from '@/components/auth/use-require-session';
import { appErrorCode } from '@/components/group/app-error-code';
import { GroupNotFound } from '@/components/group/group-not-found';
import { GuessScoreboard } from '@/components/guess/guess-scoreboard';
import { useTRPC } from '@/lib/client/trpc';
import { isBeforeDraw, isFromGiftDay } from '@/lib/schema/edition';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { BigRevealCard } from './big-reveal-card';
import { LiveGuess } from './live-guess';
import { LiveLetter } from './live-letter';
import { notice } from './presenter/presenter';
import { PresenterFrame } from './presenter/presenter-frame';
import { PresenterLoading } from './presenter/presenter-loading';
import { PresenterTitleSlide } from './presenter/presenter-title-slide';
import { UnwrapNow } from './unwrap-now';
import { useGiftDay, useGiftDayStream } from './use-gift-day';

/**
 * /g/[slug]/live: the presenter on a member's phone, from the member view, so the unwrap order stays a surprise:
 * waiting, who's next, who's unwrapping with my guess for their Santa, then the big reveal or the scoreboard.
 */
export const LiveStage = ({ groupSlug }: { groupSlug: string }) => {
  const t = useTranslations('giftday');
  const trpc = useTRPC();
  const user = useRequireSession();
  const group = useQuery({ ...trpc.group.get.queryOptions({ groupSlug }), enabled: !!user });
  const edition = group.data?.edition;
  const input = { groupSlug, editionNumber: edition?.number ?? 0 };
  const giftDay = useGiftDay(input, edition?.status ?? 'draft');
  // Whatever the status: the presenter can run before the gift day date.
  useGiftDayStream(input, Boolean(edition));
  const view = giftDay.data;
  const order = view?.unwrapOrder;

  const status = order && (
    <>
      <span aria-hidden="true" className="size-2.5 rounded-full border-2 border-outline bg-primary" />
      {t('live.status', { count: order.total })}
    </>
  );
  const frame = (children: ReactNode) => (
    <PresenterFrame night groupSlug={groupSlug} heading={group.data?.name ?? t('live.page-title')} status={status} closeLabel={t('live.close')}>
      {children}
    </PresenterFrame>
  );
  if (group.error && appErrorCode(group.error) === 'GROUP_NOT_FOUND') {
    return frame(
      <div className="px-6 py-12">
        <GroupNotFound />
      </div>
    );
  }
  if (group.error || giftDay.error) return frame(notice(t('errors.INTERNAL'), 'danger'));
  if (!view || !order?.started) {
    const loading = !group.data || (edition && !isBeforeDraw(edition) && !view);
    return frame(
      <div className="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-10 text-center">
        {loading ? <PresenterLoading /> : <PresenterTitleSlide title={edition?.status === 'drawn' ? edition.title : t('hero.title')} hint={t('live.waiting')} />}
      </div>
    );
  }
  const { guessing, reveal, swap } = view;
  const canReveal = reveal.enabled && Boolean(edition && isFromGiftDay(edition));
  const santa = guessing?.results.find((result) => result.memberId === order.current?.memberId);
  const done = order.went.filter((person) => person.done).length;
  // A plain turn: the letter. Spinning, the swap's table and the end keep the compact notice.
  const letter = order.current && !order.finished && !swap;
  return frame(
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-5 pb-[26px]">
      {letter ? (
        <LiveLetter
          name={order.current!.name}
          // `went` lists the current person only once their turn is recorded.
          position={order.went.length + (order.went.some((person) => person.memberId === order.current!.memberId) ? 0 : 1)}
          total={order.total}
          footer={santa ? t('live.from', { santa: santa.santa }) : t('live.who')}
        />
      ) : (
        <UnwrapNow order={order} guessing={guessing} swap={swap} byHand={view.byHand} className="mt-5" />
      )}
      {order.current && guessing && (
        <LiveGuess input={input} current={order.current} result={guessing.results.find((r) => r.memberId === order.current!.memberId)} />
      )}
      {order.finished && canReveal && !reveal.pairs && <p className="text-lg">{t('live.reveal-waiting')}</p>}
      <BigRevealCard reveal={reveal} guessing={guessing} />
      {/* Without the big reveal, the Santas shown at the turns are the scoreboard, as on the presenter's last slide. */}
      {order.finished && !canReveal && guessing && guessing.results.length > 0 && <GuessScoreboard guessing={guessing} />}
      <footer className="mt-auto flex flex-col gap-2.5 pt-6">
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={order.total}
          aria-valuenow={done}
          aria-label={t('live.progress', { done, total: order.total })}
          className="h-4 overflow-hidden rounded-full border-(length:--border-width) border-outline bg-surface"
        >
          <div className="candy h-full border-r-(length:--border-width) border-outline" style={{ width: `${(done / Math.max(order.total, 1)) * 100}%` }} />
        </div>
        <span className="text-sm font-bold text-green-muted">{t('live.screen')}</span>
      </footer>
    </div>
  );
};
