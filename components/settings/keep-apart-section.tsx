import { appErrorCode } from '@/components/group/app-error-code';
import { FeasibilityNote } from '@/components/group/feasibility-note';
import type { GroupData, GroupEdition } from '@/components/group/group-data';
import { KeepApartRowsEditor, KeepApartRowsWide } from '@/components/group/keep-apart-rows-editor';
import { useInvalidateGroup } from '@/components/group/use-invalidate-group';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { SettingsRow } from '@/components/ui/settings-group';
import { WebPanelFooter } from '@/components/ui/web-panel';
import { toast } from '@/components/ui/toast';
import { toExclusions } from '@/lib/exclusions';
import { isBeforeDraw } from '@/lib/schema/edition';
import { useTRPC } from '@/lib/client/trpc';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

type Organizer = NonNullable<GroupData['organizer']>;
type KeepApartSectionProps = {
  group: GroupData;
  edition: GroupEdition | null;
  organizer: Organizer;
  /** design/wichtelpost-web WebEinstellungen: rows as strips, the save button in the panel's footer bar. `before`: rows above, such as "not the same as last time". */
  wide?: boolean;
  before?: ReactNode;
};

/** Who shouldn't draw each other, with a live feasibility check. Editable before the draw only. */
export const KeepApartSection = ({ group, edition, organizer, wide = false, before }: KeepApartSectionProps) => {
  const t = useTranslations('group.keep-apart');
  const tSettings = useTranslations('settings');
  const trpc = useTRPC();
  const invalidate = useInvalidateGroup(group.slug);
  const [rows, setRows] = useState(organizer.households);
  const save = useMutation(
    trpc.group.setKeepApart.mutationOptions({
      onSuccess: () => {
        toast.add({ title: t('saved'), type: 'success' });
        void invalidate();
      },
    })
  );
  const joined = group.members.filter((m) => m.status === 'joined');
  const complete = rows.filter((row) => row.length >= 2);
  const errorCode = save.error && appErrorCode(save.error);
  const beforeDraw = Boolean(edition && isBeforeDraw(edition));
  const error = errorCode && <FieldError>{t(`errors.${errorCode === 'DRAW_IMPOSSIBLE' ? 'DRAW_IMPOSSIBLE' : 'INTERNAL'}`)}</FieldError>;
  const saveRows = () => save.mutate({ groupSlug: group.slug, households: complete });

  if (wide) {
    const editable = edition && beforeDraw;
    return (
      <>
        <div className="flex flex-col gap-4 px-7 py-6">
          {before}
          <p className="text-[16px] leading-normal font-bold text-muted">{editable ? t('description-wide') : tSettings('keep-apart-drawn')}</p>
          {editable && (
            <>
              <KeepApartRowsWide rows={rows} members={joined} onChange={setRows} />
              <FeasibilityNote participantIds={edition.participantIds} exclusions={toExclusions(complete)} members={group.members} rowCount={complete.length} wide />
              {error}
            </>
          )}
        </div>
        {editable && (
          <WebPanelFooter>
            <Button className="h-[52px] px-[26px] text-[17px]" disabled={save.isPending} onClick={saveRows}>
              {t('save')}
            </Button>
          </WebPanelFooter>
        )}
      </>
    );
  }

  return (
    <SettingsRow
      label={t('title')}
      description={beforeDraw ? t('description') : tSettings('keep-apart-drawn')}
      below={
        edition &&
        beforeDraw && (
          <div className="flex flex-col gap-6">
            <KeepApartRowsEditor rows={rows} members={joined} onChange={setRows} />
            <div className="flex flex-col gap-3">
              <FeasibilityNote participantIds={edition.participantIds} exclusions={toExclusions(complete)} members={group.members} />
              {error}
              <Button variant="neutral" className="self-start" disabled={save.isPending} onClick={saveRows}>
                {t('save')}
              </Button>
            </div>
          </div>
        )
      }
    />
  );
};
