import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { holidayOn } from '@/lib/local-date';
import { EditionKind, isPosted } from '@/lib/schema/edition';
import { cn } from '@/lib/utils';
import { Check, Gift, House, Plus, Shuffle, Users, Video } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { EditionDetailsDraft } from './use-create-draft';

type FieldsProps = {
  draft: EditionDetailsDraft;
  onChange: (patch: Partial<EditionDetailsDraft>) => void;
};

/** Gift day: an optional date; the time only once asked for, or when there is one. */
export const GiftDayFields = ({ draft, today, onChange }: FieldsProps & { today: string }) => {
  const t = useTranslations('create.details.gift-day');
  const tHoliday = useTranslations('ui.holidays');
  const [timeAsked, setTimeAsked] = useState(false);
  const holiday = draft.giftDate ? holidayOn(draft.giftDate) : undefined;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-end gap-3">
        <Field className="min-w-0 flex-1">
          <FieldLabel htmlFor="gift-date" optional className="text-[17px] font-black">
            {t('legend')}
          </FieldLabel>
          <Input
            id="gift-date"
            type="date"
            min={today}
            className="h-[54px] border-(length:--border-width) border-outline text-[17px]"
            value={draft.giftDate}
            aria-describedby={holiday ? 'gift-date-holiday' : undefined}
            onChange={(event) => onChange({ giftDate: event.target.value })}
          />
        </Field>
        {(timeAsked || draft.giftTime) && (
          <Field className="w-32 shrink-0">
            <FieldLabel htmlFor="gift-time">{t('time')}</FieldLabel>
            <Input
              id="gift-time"
              type="time"
              autoFocus={timeAsked && !draft.giftTime}
              disabled={!draft.giftDate}
              value={draft.giftTime}
              onChange={(event) => onChange({ giftTime: event.target.value })}
            />
          </Field>
        )}
        {!timeAsked && !draft.giftTime && draft.giftDate && (
          <Button type="button" variant="ghost" size="sm" className="mb-0.5" onClick={() => setTimeAsked(true)}>
            <Plus aria-hidden="true" />
            {t('time')}
          </Button>
        )}
      </div>
      {holiday && <FieldDescription id="gift-date-holiday">{tHoliday(holiday)}</FieldDescription>}
    </div>
  );
};

const exchangeIcons = { inPerson: House, online: Video };

/**
 * Under the tree or in a video call. The call is any posted mode: addresses and a video call link. 'both' is no
 * longer offered but kept when already set.
 */
export const ExchangeField = ({ draft, onChange }: FieldsProps) => {
  const t = useTranslations('create.details.exchange');
  const online = isPosted(draft);
  const choose = (next: 'inPerson' | 'online') => onChange({ exchangeMode: next === 'inPerson' ? 'inPerson' : online ? draft.exchangeMode : 'byPost' });

  return (
    <FieldSet className="gap-2">
      <FieldLegend className="mb-0 font-black data-[variant=legend]:text-[17px]">{t('label')}</FieldLegend>
      <div className="grid grid-cols-2 overflow-hidden rounded-[14px] border-(length:--border-width) border-outline">
        {(['inPerson', 'online'] as const).map((option) => {
          const Icon = exchangeIcons[option];
          const checked = (option === 'online') === online;
          return (
            <label
              key={option}
              className="relative flex h-[52px] cursor-pointer items-center justify-center gap-2 bg-white px-1 text-[15px] font-black text-ink has-checked:bg-green has-checked:text-white has-[:focus-visible]:outline-3 has-[:focus-visible]:-outline-offset-4 has-[:focus-visible]:outline-gold has-[:focus-visible]:outline-solid"
            >
              <input
                type="radio"
                name="exchange-mode"
                value={option}
                checked={checked}
                onChange={() => choose(option)}
                className="absolute inset-0 cursor-pointer appearance-none opacity-0"
              />
              <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.4} />
              {t(option)}
            </label>
          );
        })}
      </div>
      <FieldDescription className="text-[15px] font-semibold">{t(online ? 'online-help' : 'inPerson-help')}</FieldDescription>
    </FieldSet>
  );
};

/** Each kind as a postage stamp (design/wichtelpost). */
const stamps = {
  secretSanta: { icon: Gift, tone: 'bg-primary text-surface' },
  whiteElephant: { icon: Shuffle, tone: 'bg-gold text-ink' },
  conspiracy: { icon: Users, tone: 'bg-green text-surface' },
};

/** Classic, white elephant or Conspiracy Santa as three stamps, with what the picked one means underneath. */
export const KindField = ({ kind, onChange }: { kind: EditionKind; onChange: (kind: EditionKind) => void }) => {
  const t = useTranslations('create.details.kind');

  return (
    <FieldSet className="gap-3">
      <FieldLegend className="mb-3 font-black data-[variant=legend]:text-[17px]">{t('label')}</FieldLegend>
      <div className="grid grid-cols-3 gap-2.5">
        {EditionKind.options.map((option) => {
          const { icon: Icon, tone } = stamps[option];
          return (
            <label
              key={option}
              className="group/kind relative flex cursor-pointer flex-col items-center gap-2 rounded-sm border-(length:--border-width) border-dashed border-line bg-white px-1.5 pt-2.5 pb-3 has-checked:-rotate-3 has-checked:border-solid has-checked:border-outline has-checked:shadow-[4px_4px_0_var(--color-outline)] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-focus has-[:focus-visible]:outline-solid"
            >
              <input
                type="radio"
                name="edition-kind"
                value={option}
                checked={kind === option}
                onChange={() => onChange(option)}
                aria-describedby="edition-kind-explain"
                className="absolute inset-0 cursor-pointer appearance-none opacity-0"
              />
              <span
                aria-hidden="true"
                className={cn(
                  'mt-[5px] mb-1 grid h-[66px] w-[62px] place-items-center rounded-none border-2 border-outline outline-3 outline-offset-3 outline-line outline-dotted group-has-checked/kind:outline-outline',
                  tone
                )}
              >
                <Icon className="size-8" strokeWidth={2.4} />
              </span>
              <span className="text-center text-[13px] leading-tight font-black">{t(option)}</span>
              <span
                aria-hidden="true"
                className="absolute -top-2.5 -right-2 hidden size-7 place-items-center rounded-full border-(length:--border-width) border-outline bg-gold group-has-checked/kind:grid"
              >
                <Check className="size-3.5" strokeWidth={3.5} />
              </span>
            </label>
          );
        })}
      </div>
      <p id="edition-kind-explain" className="rounded-lg bg-page px-3.5 py-2.5 text-[15px] leading-[1.45] font-bold">
        {t(`subtitle.${kind}`)}
      </p>
    </FieldSet>
  );
};
