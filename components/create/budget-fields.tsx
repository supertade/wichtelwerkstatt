import { FieldLegend, FieldSet } from '@/components/ui/field';
import { useTranslations } from 'next-intl';
import type { EditionDetailsDraft } from './use-create-draft';

type BudgetFieldsProps = {
  draft: EditionDetailsDraft;
  onChange: (patch: Partial<EditionDetailsDraft>) => void;
};

const currencySymbol = (currency: string) =>
  new Intl.NumberFormat('de-DE', { style: 'currency', currency }).formatToParts(0).find((part) => part.type === 'currency')?.value ?? currency;

type AmountInputProps = { id: string; label: string; value: string; min: string; placeholder: string; onChange: (value: string) => void };

const AmountInput = ({ id, label, value, min, placeholder, onChange }: AmountInputProps) => (
  <label
    htmlFor={id}
    className="flex h-[54px] items-center gap-2 rounded-lg border-(length:--border-width) border-outline bg-white px-3.5 text-[15px] font-bold text-muted has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus has-[:focus-visible]:outline-solid"
  >
    {label}
    <input
      id={id}
      type="number"
      inputMode="decimal"
      min={min}
      step="0.01"
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full min-w-0 bg-transparent text-[17px] text-ink outline-none placeholder:text-muted"
    />
  </label>
);

/** Optional budget: "von" alone is a fixed amount, with "bis" a range. The currency stays what the draft has (EUR by default). */
export const BudgetFields = ({ draft, onChange }: BudgetFieldsProps) => {
  const t = useTranslations('create.details.budget');
  const symbol = currencySymbol(draft.currency);

  return (
    <FieldSet className="gap-2">
      <FieldLegend optional className="mb-0 font-black data-[variant=legend]:text-[17px]">
        {t('legend')}
      </FieldLegend>
      <div className="grid grid-cols-2 gap-2.5">
        {(
          [
            ['budget-amount', t('from'), draft.budgetAmount, '0', '20', (value: string) => onChange({ budgetAmount: value })],
            ['budget-max', t('max'), draft.budgetMax, draft.budgetAmount || '0', '40', (value: string) => onChange({ budgetMax: value })],
          ] as const
        ).map(([id, label, value, min, placeholder, change]) => (
          <div key={id} className="relative">
            <AmountInput id={id} label={label} value={value} min={min} placeholder={placeholder} onChange={change} />
            <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-[15px] font-bold text-muted">
              {symbol}
            </span>
          </div>
        ))}
      </div>
    </FieldSet>
  );
};
