import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { WebLabel, webInput } from '@/components/ui/web-panel';
import { addDays, holidayOn } from '@/lib/local-date';
import { drawsNames, EditionKind, isPosted } from '@/lib/schema/edition';
import { cn } from '@/lib/utils';
import { Check, Gift, House, Shuffle, Users, Video } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { EditionDraft } from './edition-draft';

/**
 * The edition form's fields from lg on, laid out as "Die Runde" in design/wichtelpost-web WebEinstellungen. The phone
 * layout keeps the create flow's fields (components/create); the draft and its rules are the same.
 */

type WideFieldsProps = {
  draft: EditionDraft;
  today: string;
  /** Before the draw: the kind and the draw date can still change. */
  beforeDraw: boolean;
  onChange: (patch: Partial<EditionDraft>) => void;
  onKind: (kind: EditionKind) => void;
  /** Field-level errors, rendered under their field. */
  titleError?: ReactNode;
  callUrlError?: ReactNode;
};

const hint = 'text-[14px] font-bold text-muted';
const twoUp = 'grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-[18px]';
const stamps = {
  secretSanta: { icon: Gift, tone: 'bg-primary text-surface' },
  whiteElephant: { icon: Shuffle, tone: 'bg-gold text-ink' },
  conspiracy: { icon: Users, tone: 'bg-green text-surface' },
};

const DateField = ({ id, label, value, min, max, help, onChange }: { id: string; label: string; value: string; min: string; max?: string; help?: ReactNode; onChange: (value: string) => void }) => (
  <div className="flex flex-col gap-2">
    <WebLabel htmlFor={id} optional>
      {label}
    </WebLabel>
    <Input id={id} type="date" min={min} max={max} value={value} aria-describedby={help ? `${id}-help` : undefined} className={webInput} onChange={(event) => onChange(event.target.value)} />
    {help && (
      <span id={`${id}-help`} className={hint}>
        {help}
      </span>
    )}
  </div>
);

const KindTiles = ({ kind, onKind }: { kind: EditionKind; onKind: (kind: EditionKind) => void }) => {
  const t = useTranslations('create.details.kind');
  const tShort = useTranslations('settings.edition.kind-short');
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 text-[17px] font-black">{t('label')}</legend>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-4">
        {EditionKind.options.map((option) => {
          const { icon: Icon, tone } = stamps[option];
          return (
            <label
              key={option}
              className="group/kind relative flex cursor-pointer items-center gap-3.5 rounded-lg border-(length:--border-width) border-dashed border-line bg-white p-3.5 has-checked:-rotate-2 has-checked:border-solid has-checked:border-outline has-checked:shadow-[4px_4px_0_var(--color-outline)] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-focus has-[:focus-visible]:outline-solid"
            >
              <input type="radio" name="edition-kind" value={option} checked={kind === option} onChange={() => onKind(option)} className="absolute inset-0 cursor-pointer appearance-none opacity-0" />
              <span
                aria-hidden="true"
                className={cn('m-[5px] grid h-[60px] w-[54px] flex-none place-items-center border-2 border-outline outline-3 outline-offset-3 outline-line outline-dotted group-has-checked/kind:outline-outline', tone)}
              >
                <Icon className="size-7" strokeWidth={2.4} />
              </span>
              <span className="flex min-w-0 flex-col gap-0.5 text-left">
                <span className="text-[16px] font-black">{t(option)}</span>
                <span className="text-[14px] leading-[1.35] font-bold text-muted">{tShort(option)}</span>
              </span>
              <span aria-hidden="true" className="absolute -top-3 -right-2.5 hidden size-[30px] place-items-center rounded-full border-(length:--border-width) border-outline bg-gold group-has-checked/kind:grid">
                <Check className="size-4" strokeWidth={3.5} />
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
};

/** "Sonntag, in 4 Wochen", or the holiday's name instead of the weekday. */
const useGiftDateHint = (date: string, today: string) => {
  const format = useFormatter();
  const tHoliday = useTranslations('ui.holidays');
  if (!date) return undefined;
  const noon = (day: string) => new Date(`${day}T12:00:00`);
  const holiday = holidayOn(date);
  const day = holiday ? tHoliday(holiday) : format.dateTime(noon(date), { weekday: 'long' });
  if (date === today) return day;
  // Weeks up to two months ahead ("in 4 Wochen"), as the design counts; days for the first week.
  const days = Math.round((noon(date).getTime() - noon(today).getTime()) / 86_400_000);
  const unit = Math.abs(days) < 7 ? 'day' : Math.abs(days) <= 60 ? 'week' : 'month';
  return `${day}, ${format.relativeTime(noon(date), { now: noon(today), unit })}`;
};

const PlaceOrCallField = ({ draft, onChange, callUrlError }: Pick<WideFieldsProps, 'draft' | 'onChange' | 'callUrlError'>) => {
  const t = useTranslations('settings.edition');
  if (isPosted(draft)) {
    if (!draft.giftDate) return null;
    return (
      <div className="flex max-w-[460px] flex-col gap-2">
        <WebLabel htmlFor="edition-call-url" optional className="text-[15px]">
          {t('call-url')}
        </WebLabel>
        <Input
          id="edition-call-url"
          type="url"
          inputMode="url"
          placeholder="https://"
          maxLength={2000}
          value={draft.callUrl}
          aria-invalid={callUrlError ? 'true' : undefined}
          aria-describedby={callUrlError ? 'edition-call-url-error' : 'edition-call-url-help'}
          className={cn(webInput, 'h-[50px] text-[16px]')}
          onChange={(event) => onChange({ callUrl: event.target.value })}
        />
        {callUrlError ?? (
          <span id="edition-call-url-help" className={hint}>
            {t('call-url-help')}
          </span>
        )}
      </div>
    );
  }
  return (
    <div className="flex max-w-[460px] flex-col gap-2">
      <WebLabel htmlFor="edition-place" optional className="text-[15px]">
        {t('place')}
      </WebLabel>
      <Input
        id="edition-place"
        maxLength={200}
        placeholder={t('place-placeholder')}
        value={draft.place}
        className={cn(webInput, 'h-[50px] text-[16px]')}
        onChange={(event) => onChange({ place: event.target.value })}
      />
    </div>
  );
};

const ExchangeToggle = ({ draft, onChange }: Pick<WideFieldsProps, 'draft' | 'onChange'>) => {
  const t = useTranslations('create.details.exchange');
  const online = isPosted(draft);
  const choose = (next: 'inPerson' | 'online') => onChange({ exchangeMode: next === 'inPerson' ? 'inPerson' : online ? draft.exchangeMode : 'byPost' });
  return (
    <>
      <div className="grid max-w-[460px] grid-cols-2 overflow-hidden rounded-[14px] border-(length:--border-width) border-outline">
        {(['inPerson', 'online'] as const).map((option) => {
          const Icon = option === 'inPerson' ? House : Video;
          return (
            <label
              key={option}
              className="relative flex h-[52px] cursor-pointer items-center justify-center gap-2 bg-white text-[15px] font-black text-ink has-checked:bg-green has-checked:text-white has-[:focus-visible]:outline-3 has-[:focus-visible]:-outline-offset-4 has-[:focus-visible]:outline-gold has-[:focus-visible]:outline-solid"
            >
              <input type="radio" name="exchange-mode" value={option} checked={(option === 'online') === online} onChange={() => choose(option)} className="absolute inset-0 cursor-pointer appearance-none opacity-0" />
              <Icon aria-hidden="true" className="size-[18px] shrink-0" strokeWidth={2.4} />
              {t(option)}
            </label>
          );
        })}
      </div>
      <p className="text-[15px] font-bold text-muted">{t(online ? 'online-help' : 'inPerson-help')}</p>
    </>
  );
};

const currencySymbol = (currency: string) =>
  new Intl.NumberFormat('de-DE', { style: 'currency', currency }).formatToParts(0).find((part) => part.type === 'currency')?.value ?? currency;

const BudgetRange = ({ draft, onChange }: Pick<WideFieldsProps, 'draft' | 'onChange'>) => {
  const t = useTranslations('create.details.budget');
  const symbol = currencySymbol(draft.currency);
  const amounts = [
    { id: 'budget-amount', label: t('from'), value: draft.budgetAmount, min: '0', change: (value: string) => onChange({ budgetAmount: value }) },
    { id: 'budget-max', label: t('max'), value: draft.budgetMax, min: draft.budgetAmount || '0', change: (value: string) => onChange({ budgetMax: value }) },
  ];
  return (
    <fieldset>
      <WebLabel as="legend" optional className="mb-2">
        {t('legend')}
      </WebLabel>
      <div className="grid max-w-[460px] grid-cols-2 gap-3.5">
        {amounts.map(({ id, label, value, min, change }) => (
          <label
            key={id}
            htmlFor={id}
            className="flex h-[54px] items-center gap-2.5 rounded-xl border-(length:--border-width) border-outline bg-white px-4 text-[15px] font-extrabold text-muted has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus has-[:focus-visible]:outline-solid"
          >
            {label}
            <input
              id={id}
              type="number"
              inputMode="decimal"
              min={min}
              step="0.01"
              value={value}
              onChange={(event) => change(event.target.value)}
              className="w-full min-w-0 bg-transparent text-[17px] text-ink outline-none"
            />
            <span aria-hidden="true">{symbol}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
};

export const EditionFieldsWide = ({ draft, today, beforeDraw, onChange, onKind, titleError, callUrlError }: WideFieldsProps) => {
  const t = useTranslations('settings.edition');
  const tGiftDay = useTranslations('create.details.gift-day');
  const tExchange = useTranslations('create.details.exchange');
  const giftHint = useGiftDateHint(draft.giftDate, today);
  const giftDay = draft.giftDate || undefined;
  const draws = drawsNames(draft);

  return (
    <>
      <div className="flex flex-col gap-2">
        <WebLabel htmlFor="edition-title">{t('name')}</WebLabel>
        <Input
          id="edition-title"
          autoComplete="off"
          data-1p-ignore
          data-lpignore="true"
          data-bwignore
          required
          maxLength={80}
          value={draft.title}
          className={webInput}
          onChange={(event) => onChange({ title: event.target.value })}
        />
        {titleError}
      </div>
      {beforeDraw && <KindTiles kind={draft.kind} onKind={onKind} />}
      <div className={twoUp}>
        <DateField id="gift-date" label={t('gift-date')} value={draft.giftDate} min={today} help={giftHint} onChange={(giftDate) => onChange({ giftDate })} />
        <div className="flex flex-col gap-2">
          <WebLabel htmlFor="gift-time" optional>
            {tGiftDay('time')}
          </WebLabel>
          <Input id="gift-time" type="time" disabled={!draft.giftDate} value={draft.giftTime} className={webInput} onChange={(event) => onChange({ giftTime: event.target.value })} />
        </div>
      </div>
      <div className="flex flex-col gap-2.5">
        {draws ? (
          <fieldset className="flex flex-col gap-2.5">
            <legend className="mb-2.5 text-[17px] font-black">{tExchange('label')}</legend>
            <ExchangeToggle draft={draft} onChange={onChange} />
          </fieldset>
        ) : null}
        <PlaceOrCallField draft={draws ? draft : { ...draft, exchangeMode: 'inPerson' }} onChange={onChange} callUrlError={callUrlError} />
      </div>
      {draws && (
        <div className={twoUp}>
          {beforeDraw && (
            <DateField
              id="edition-drawOn"
              label={t('draw-on')}
              value={draft.drawOn}
              min={today}
              max={giftDay && addDays(giftDay, -1)}
              help={t('draw-on-short')}
              onChange={(drawOn) => onChange({ drawOn })}
            />
          )}
          <DateField id="edition-wishlistBy" label={t('wishlist-by')} value={draft.wishlistBy} min={today} max={giftDay} help={t('wishlist-by-help')} onChange={(wishlistBy) => onChange({ wishlistBy })} />
          {draft.exchangeMode !== 'inPerson' && (
            <DateField id="edition-postBy" label={t('post-by')} value={draft.postBy} min={today} max={giftDay} onChange={(postBy) => onChange({ postBy })} />
          )}
        </div>
      )}
      <BudgetRange draft={draft} onChange={onChange} />
      <div className="flex flex-col gap-2">
        <WebLabel htmlFor="edition-notes" optional>
          {t('notes')}
        </WebLabel>
        <Textarea
          id="edition-notes"
          rows={3}
          maxLength={2000}
          placeholder={t('notes-placeholder')}
          value={draft.notes}
          aria-describedby="edition-notes-help"
          className="min-h-0 rounded-xl border-(length:--border-width) border-outline px-4 py-3.5 text-[16px] font-semibold"
          onChange={(event) => onChange({ notes: event.target.value })}
        />
        <span id="edition-notes-help" className={hint}>
          {t('notes-wide-help')}
        </span>
      </div>
    </>
  );
};
