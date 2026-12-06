import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { useTRPC } from '@/lib/client/trpc';
import { useMutation } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { GroupData } from './group-data';
import { IconCardTitle } from '@/components/ui/icon-card-title';
import { useInvalidateGroup } from './use-invalidate-group';

const usePendingRequests = (group: GroupData) => {
  const trpc = useTRPC();
  const invalidate = useInvalidateGroup(group.slug);
  const approve = useMutation(trpc.membership.approve.mutationOptions({ onSuccess: invalidate }));
  const reject = useMutation(trpc.membership.reject.mutationOptions({ onSuccess: invalidate }));
  return {
    requested: group.members.filter((m) => m.status === 'requested'),
    busy: approve.isPending || reject.isPending,
    approve: (memberId: string) => approve.mutate({ groupSlug: group.slug, memberId }),
    reject: (memberId: string) => reject.mutate({ groupSlug: group.slug, memberId }),
  };
};

/** design/wichtelpost-web WebEinstellungen: one gold "Klopf, klopf" note per person asking to join. */
export const PendingRequestsWide = ({ group }: { group: GroupData }) => {
  const t = useTranslations('group.requests');
  const { requested, busy, approve, reject } = usePendingRequests(group);

  return requested.map((person) => (
    <section
      key={person.id}
      aria-label={t('wide-label')}
      className="relative flex -rotate-[0.5deg] flex-wrap items-center gap-x-6 gap-y-4 rounded-2xl border-(length:--border-width) border-outline bg-gold px-7 py-6 shadow-[6px_6px_0_var(--color-outline)]"
    >
      <span className="absolute -top-[15px] left-6 rounded-full border-(length:--border-width) border-outline bg-primary px-3.5 py-[3px] text-[13px] font-black tracking-[0.06em] text-white uppercase">
        {t('knock')}
      </span>
      <span aria-hidden="true" className="grid size-[52px] flex-none place-items-center rounded-full border-(length:--border-width) border-outline bg-surface font-heading text-[22px]">
        {person.name.trim().slice(0, 1).toUpperCase()}
      </span>
      <div className="flex min-w-0 flex-[1_1_260px] flex-col">
        <span className="text-[19px] font-black break-words">{t('wants-in', { name: person.name })}</span>
        <span className="text-[15px] font-bold">{[person.email, t('via-link')].filter(Boolean).join(' · ')}</span>
      </div>
      <div className="flex gap-2.5">
        <Button variant="green" className="h-[50px]" disabled={busy} onClick={() => approve(person.id)}>
          {t('approve')}
        </Button>
        <Button variant="neutral" className="h-[50px]" disabled={busy} onClick={() => reject(person.id)}>
          {t('reject')}
        </Button>
      </div>
    </section>
  ));
};

/** People who joined via a link that needs approval. Organizer only. */
export const PendingRequests = ({ group }: { group: GroupData }) => {
  const t = useTranslations('group.requests');
  const { requested, busy, approve, reject } = usePendingRequests(group);

  if (requested.length === 0) return null;
  return (
    <Card className="bg-yellow">
      <CardHeader>
        <IconCardTitle icon={UserPlus} tone="mint">
          {t('title', { count: requested.length })}
        </IconCardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-4">
          {requested.map((person) => (
            <li key={person.id} className="flex flex-wrap items-center gap-3">
              <span className="flex-1 font-semibold break-all">
                {person.name} {person.email && <span className="font-normal">({person.email})</span>}
              </span>
              <Button size="sm" disabled={busy} onClick={() => approve(person.id)}>
                {t('approve')}
              </Button>
              <Button size="sm" variant="neutral" disabled={busy} onClick={() => reject(person.id)}>
                {t('reject')}
              </Button>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
};
