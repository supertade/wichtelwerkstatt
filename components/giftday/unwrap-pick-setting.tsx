import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { SettingsRow, settingsHelpId } from '@/components/ui/settings-group';
import { useTRPC } from '@/lib/client/trpc';
import type { UnwrapPick } from '@/lib/schema/edition';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useGiftDayError } from './use-gift-day-error';
import { useRefreshGiftDay } from './use-refresh-gift-day';

const picks: UnwrapPick[] = ['reel', 'dice'];

type UnwrapPickSettingProps = { groupSlug: string; editionNumber: number; pick: UnwrapPick };

/** Organizer: the reel picks who's up (default), or the group rolls real dice and the presenter taps them. Turns taken stay. */
export const UnwrapPickSetting = ({ groupSlug, editionNumber, pick }: UnwrapPickSettingProps) => {
  const t = useTranslations('giftday.order');
  const id = useId();
  const trpc = useTRPC();
  const refresh = useRefreshGiftDay();
  const onError = useGiftDayError();
  const setPick = useMutation(trpc.giftday.setPick.mutationOptions({ onSettled: refresh, onError }));
  const shown = setPick.isPending ? setPick.variables.pick : pick;

  return (
    <SettingsRow label={t('pick-label')} description={t(`pick-help.${shown}`)} htmlFor={id}>
      <NativeSelect
        id={id}
        aria-describedby={settingsHelpId(id)}
        value={shown}
        onChange={(event) => setPick.mutate({ groupSlug, editionNumber, pick: event.target.value as UnwrapPick })}
      >
        {picks.map((option) => (
          <NativeSelectOption key={option} value={option}>
            {t(`picks.${option}`)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </SettingsRow>
  );
};
