import { useInvalidateGroup } from '@/components/group/use-invalidate-group';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { toast } from '@/components/ui/toast';
import { WebLabel } from '@/components/ui/web-panel';
import { useTRPC } from '@/lib/client/trpc';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

/** The group's time zone (organizer only): gift day, reminders and scheduled draws follow it. */
/** `wide`: label, then select and save button on one line, the help below. */
export const GroupTimeZoneForm = ({ slug, timeZone, wide = false }: { slug: string; timeZone: string; wide?: boolean }) => {
  const t = useTranslations('settings');
  const trpc = useTRPC();
  const invalidate = useInvalidateGroup(slug);
  const [value, setValue] = useState(timeZone);
  const save = useMutation(
    trpc.settings.setTimeZone.mutationOptions({
      onSuccess: () => {
        toast.add({ title: t('saved'), type: 'success' });
        void invalidate();
      },
    })
  );
  const zones = Intl.supportedValuesOf('timeZone');
  // The list leaves out valid aliases (UTC, Etc/GMT+1) and differs per browser.
  const options = zones.includes(timeZone) ? zones : [timeZone, ...zones];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ groupSlug: slug, timeZone: value });
  };

  const select = (
    <NativeSelect
      id="settings-time-zone"
      value={value}
      aria-describedby={wide ? 'settings-time-zone-help' : undefined}
      className={wide ? 'flex-[1_1_260px] [&_select]:h-[54px] [&_select]:rounded-xl [&_select]:border-(length:--border-width) [&_select]:border-outline [&_select]:pl-4 [&_select]:text-[17px]' : undefined}
      onChange={(event) => setValue(event.target.value)}
    >
      {options.map((zone) => (
        <NativeSelectOption key={zone} value={zone}>
          {zone}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );

  if (wide) {
    return (
      <form onSubmit={submit} className="flex flex-col gap-2">
        <WebLabel htmlFor="settings-time-zone">{t('time-zone.label')}</WebLabel>
        <div className="flex flex-wrap gap-3">
          {select}
          <Button type="submit" className="h-[54px] px-6" disabled={save.isPending}>
            {t('save')}
          </Button>
        </div>
        <span id="settings-time-zone-help" className="text-[14px] font-bold text-muted">
          {t('time-zone.help')}
        </span>
        {save.error && <FieldError>{t('errors.INTERNAL')}</FieldError>}
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field>
        <FieldLabel htmlFor="settings-time-zone" hint={t('time-zone.help')}>{t('time-zone.label')}</FieldLabel>
        {select}
        {save.error && <FieldError>{t('errors.INTERNAL')}</FieldError>}
      </Field>
      <Button type="submit" className="self-start" disabled={save.isPending}>
        {t('save')}
      </Button>
    </form>
  );
};
