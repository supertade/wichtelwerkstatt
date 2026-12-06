import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { todayIn } from '@/lib/local-date';
import { GroupName } from '@/lib/schema/group';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { fieldIssue, type FieldIssue } from '../group/field-issue';
import { BudgetFields } from './budget-fields';
import { ExchangeField, GiftDayFields, KindField } from './gift-day-fields';
import type { CreateDraft } from './use-create-draft';
import { drawsNames } from '@/lib/schema/edition';

type DetailsStepProps = {
  draft: CreateDraft;
  timeZone: string;
  onChange: (patch: Partial<CreateDraft>) => void;
  submitLabel: string;
  busy: boolean;
  onNext: () => void;
};

/**
 * Step 1: what kind and its name. Gift day is optional; time, budget and posting only show when asked for.
 * Kinds without a draw are played together, so they don't ask about posting.
 */
export const DetailsStep = ({ draft, timeZone, onChange, submitLabel, busy, onNext }: DetailsStepProps) => {
  const t = useTranslations('create.details');
  const tIssues = useTranslations('group.issues');
  const [nameIssue, setNameIssue] = useState<FieldIssue | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const issue = fieldIssue(GroupName, draft.name);
    setNameIssue(issue);
    if (!issue) onNext();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-[26px]">
      <FieldGroup className="gap-[26px]">
        <KindField kind={draft.kind} onChange={(kind) => onChange({ kind })} />
        <Field data-invalid={nameIssue ? 'true' : undefined}>
          <FieldLabel htmlFor="group-name" className="text-[17px] font-black">
            {t('name')}
          </FieldLabel>
          <Input
            id="group-name"
            autoComplete="off"
            data-1p-ignore
            data-lpignore="true"
            data-bwignore
            required
            maxLength={80}
            autoFocus
            placeholder={t('name-placeholder')}
            className="h-[54px] border-(length:--border-width) border-outline text-[17px]"
            value={draft.name}
            aria-invalid={nameIssue ? 'true' : undefined}
            aria-describedby={nameIssue ? 'group-name-error' : undefined}
            onChange={(event) => onChange({ name: event.target.value })}
          />
          {nameIssue && <FieldError id="group-name-error">{tIssues(nameIssue)}</FieldError>}
        </Field>
        {drawsNames(draft) && <ExchangeField draft={draft} onChange={onChange} />}
        <GiftDayFields draft={draft} today={todayIn(timeZone)} onChange={onChange} />
        <BudgetFields draft={draft} onChange={onChange} />
      </FieldGroup>
      <Button type="submit" size="lg" className="h-[58px] text-lg [--box-radius:14px] shadow-[4px_4px_0_var(--color-outline)]" disabled={busy}>
        {submitLabel}
        <ArrowRight aria-hidden="true" strokeWidth={2.8} />
      </Button>
    </form>
  );
};
