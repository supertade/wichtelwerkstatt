import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PersonName } from '@/lib/schema/common';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent, type ReactNode } from 'react';
import { fieldIssue, type FieldIssue } from '../group/field-issue';

export type NameFormTexts = {
  name: string;
  nameHelp: string;
  /** Shown instead of the name field when signed in with a name. */
  signedIn: string;
  submit: string;
};

type NameFormProps = {
  texts: NameFormTexts;
  name: string;
  /** Signed out, or signed in without a usable name: the name is all we ask (no email, lib/key.ts). */
  askName: boolean;
  busy: boolean;
  onChange: (name: string) => void;
  onSubmit: () => void;
  /** Extra buttons next to submit, e.g. Back. */
  children?: ReactNode;
};

/** The name, when asked: create's organizer step and joining. */
export const NameForm = ({ texts, name, askName, busy, onChange, onSubmit, children }: NameFormProps) => {
  const tIssues = useTranslations('group.issues');
  const [issue, setIssue] = useState<FieldIssue | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = askName ? fieldIssue(PersonName, name) : null;
    setIssue(next);
    if (!next) onSubmit();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <FieldGroup>
        {askName ? (
          <Field data-invalid={issue ? 'true' : undefined}>
            <FieldLabel htmlFor="person-name" hint={texts.nameHelp}>
              {texts.name}
            </FieldLabel>
            <Input
              id="person-name"
              required
              maxLength={50}
              autoComplete="name"
              value={name}
              aria-invalid={issue ? 'true' : undefined}
              aria-describedby={issue ? 'person-name-error' : undefined}
              onChange={(event) => onChange(event.target.value)}
            />
            {issue && <FieldError id="person-name-error">{tIssues(issue)}</FieldError>}
          </Field>
        ) : (
          <p className="text-muted">{texts.signedIn}</p>
        )}
      </FieldGroup>
      <div className="flex flex-col gap-3 xs:flex-row">
        <Button type="submit" size="lg" disabled={busy}>
          {texts.submit}
        </Button>
        {children}
      </div>
    </form>
  );
};
