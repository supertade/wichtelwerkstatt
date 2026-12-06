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
import { SettingsGroup, SettingsRow } from '@/components/ui/settings-group';
import { WebDisclosure, WebIconTile } from '@/components/ui/web-panel';
import { RedrawDialog } from './redraw-section';
import type { GroupData, GroupEdition } from '@/components/group/group-data';
import { useState, type ReactElement, type ReactNode } from 'react';
import { useTRPC } from '@/lib/client/trpc';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/router';

/** "Für alle löschen" behind a confirmation; `trigger` is the button that opens it. */
const DeleteGroupDialog = ({ slug, groupName, trigger }: { slug: string; groupName: string; trigger: ReactElement }) => {
  const t = useTranslations('settings');
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const remove = useMutation(
    trpc.settings.deleteGroup.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries(trpc.account.groups.pathFilter());
        await router.push('/app');
      },
    })
  );

  return (
        <Dialog>
          <DialogTrigger render={trigger}>{t('danger.button')}</DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('danger.confirm-title', { group: groupName })}</DialogTitle>
              <DialogDescription>{t('danger.confirm-description')}</DialogDescription>
            </DialogHeader>
            {remove.error && (
              <p role="alert" className="text-danger">
                {t('errors.INTERNAL')}
              </p>
            )}
            <DialogFooter>
              <DialogClose render={<Button variant="neutral" />}>{t('danger.cancel')}</DialogClose>
              <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate({ groupSlug: slug })}>
                {t('danger.confirm')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
  );
};

/** Delete the group for everyone. */
export const DangerZone = ({ slug, groupName }: { slug: string; groupName: string }) => {
  const t = useTranslations('settings');
  return (
    <SettingsGroup id="danger" title={t('danger.title')} icon={TriangleAlert} tone="yellow" collapsible danger>
      <SettingsRow label={t('danger.description')}>
        <DeleteGroupDialog slug={slug} groupName={groupName} trigger={<Button variant="neutral" />} />
      </SettingsRow>
    </SettingsGroup>
  );
};

const DangerRow = ({ title, description, children }: { title: string; description: string; children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-[18px]">
    <div className="flex flex-[1_1_300px] flex-col gap-0.5">
      <span className="text-[17px] font-black">{title}</span>
      <span className="text-[15px] font-bold text-muted">{description}</span>
    </div>
    {children}
  </div>
);

const dangerButton = 'h-[46px] rounded-[10px] px-[18px] text-[15px]';

type DangerZoneWideProps = { group: GroupData; edition: GroupEdition | null };

/**
 * design/wichtelpost-web WebEinstellungen: open, on red stripes, one row per thing that can't be undone. Drawing all
 * names again (organizers, while drawn) and deleting the group (the owner).
 */
export const DangerZoneWide = ({ group, edition }: DangerZoneWideProps) => {
  const t = useTranslations('settings');
  const tRedraw = useTranslations('draw.redraw');
  const [redrawing, setRedrawing] = useState(false);
  const canRedraw = edition?.status === 'drawn';

  if (!canRedraw && !group.me.isOwner) return null;
  return (
    <WebDisclosure
      id="danger"
      title={t('danger.title')}
      subtitle={t('danger.subtitle')}
      icon={<WebIconTile icon={TriangleAlert} className="rotate-3 bg-gold text-ink" />}
      defaultOpen
      danger
    >
      <div className="mx-5 mb-5 divide-y-2 divide-dashed divide-tan rounded-xl border-(length:--border-width) border-outline bg-surface">
        {canRedraw && (
          <DangerRow title={tRedraw('title')} description={tRedraw('description')}>
            <Button variant="neutral" className={`${dangerButton} border-red-dark text-red-dark shadow-none!`} onClick={() => setRedrawing(true)}>
              {tRedraw('button')}
            </Button>
            {redrawing && <RedrawDialog group={group} edition={edition} onClose={() => setRedrawing(false)} />}
          </DangerRow>
        )}
        {group.me.isOwner && (
          <DangerRow title={t('danger.button')} description={t('danger.wide-description', { group: group.name })}>
            <DeleteGroupDialog slug={group.slug} groupName={group.name} trigger={<Button variant="danger" className={dangerButton} />} />
          </DangerRow>
        )}
      </div>
    </WebDisclosure>
  );
};
