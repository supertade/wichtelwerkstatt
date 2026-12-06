import type { EditionInput } from '@/components/between/edition-input';
import { useTRPC } from '@/lib/client/trpc';
import { isBeforeDraw, type EditionStatus } from '@/lib/schema/edition';
import { keepLive } from '@/lib/schema/live';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import superjson from 'superjson';

/** Unwrap order, mode and big reveal from the draw on; the page's `useGiftDayStream` keeps it current. */
export const useGiftDay = (input: EditionInput, status: EditionStatus) => {
  const trpc = useTRPC();
  return useQuery({ ...trpc.giftday.get.queryOptions(input), enabled: !isBeforeDraw({ status }) });
};

const CHECK_EVERY_MS = 2_000;

/**
 * The server pushes the gift day view after every change, so phones follow the presenter, and a second presenter
 * screen its own view. One per page: the other `useGiftDay` callers read the same cache. Every new connection gets
 * the current view first; `keepLive` opens one when the old one went silent or the phone wakes up.
 */
export const useGiftDayStream = ({ groupSlug, editionNumber }: EditionInput, enabled: boolean) => {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    const queryKey = trpc.giftday.get.queryKey({ groupSlug, editionNumber });
    const url = `/api/giftday/${encodeURIComponent(groupSlug)}/${editionNumber}`;
    const live = keepLive(() => new EventSource(url), (data) => {
      queryClient.setQueryData(queryKey, superjson.parse(data));
      void queryClient.invalidateQueries(trpc.giftday.presenter.queryFilter({ groupSlug, editionNumber }));
    });
    const check = setInterval(live.check, CHECK_EVERY_MS);
    const wake = () => {
      if (document.visibilityState === 'visible') live.reconnect();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', live.reconnect);
    return () => {
      clearInterval(check);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', live.reconnect);
      live.close();
    };
  }, [trpc, queryClient, groupSlug, editionNumber, enabled]);
};
