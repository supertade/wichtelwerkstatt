import { FlowPage } from '@/components/shell/flow-page';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { LogoAnimation } from '@/components/logo-animation/logo-animation';
import { authClient } from '@/lib/client/auth';
import { useTRPC } from '@/lib/client/trpc';
import { useFocusStepHeading } from '@/lib/client/use-focus-step-heading';
import { cn } from '@/lib/utils';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { appErrorCode, knownAppError } from '../group/app-error-code';
import { stepSegmentClass } from '../group/phase-stepper';
import { keySignUp } from '@/lib/client/key';
import { KeyLinkCard } from '../key/key-link-card';
import { NameForm } from '../join/name-form';
import { CreatedShare } from './created-share';
import { toCreateInput } from './create-input';
import { DetailsStep } from './details-step';
import { useCreateDraft } from './use-create-draft';

type Step = 'details' | 'organizer';

const knownErrors = ['RATE_LIMITED', 'DATE_IN_PAST', 'INVALID_INPUT', 'UNAUTHENTICATED'] as const;
const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The phase stepper's track, small. A status, not navigation. */
const StepTrack = ({ step, total }: { step: number; total: number }) => {
  const t = useTranslations('create');
  return (
    <div className="flex items-center gap-3">
      <div aria-hidden="true" className="flex items-center gap-1.5">
        {Array.from({ length: total }, (_, index) => (
          <span key={index} className={cn('w-14', stepSegmentClass(index + 1, step))} />
        ))}
      </div>
      <span className="text-[15px] font-extrabold text-muted">{t('step', { step, total })}</span>
    </div>
  );
};

/**
 * /new: details → organizer name, which creates an account with a personal key link (no email, lib/key.ts) and the
 * group → the key, shown once → share. Signed in with a name, details → share.
 */
export const CreateFlow = () => {
  const t = useTranslations('create');
  const tAuth = useTranslations('auth');
  const trpc = useTRPC();
  const session = authClient.useSession();
  const { draft, restored, update, clear } = useCreateDraft();
  const [step, setStep] = useState<Step>('details');
  const [key, setKey] = useState<string | null>(null);
  const heading = useFocusStepHeading(step);
  const signUp = useMutation({ mutationFn: keySignUp });
  const create = useMutation(
    trpc.group.create.mutationOptions({
      onSuccess: () => {
        clear();
        // The account may just have got its name.
        void session.refetch();
      },
      onError: (error) => {
        if (appErrorCode(error) === 'NAME_REQUIRED') void session.refetch();
      },
    })
  );

  if (restored === 'pending' || session.isPending) return <LogoAnimation variant="loading" />;
  if (create.data && key) {
    return (
      <FlowPage title={tAuth('key.title')} headingRef={heading}>
        <Card>
          <CardContent>
            <KeyLinkCard value={key} onContinue={() => setKey(null)} />
          </CardContent>
        </Card>
      </FlowPage>
    );
  }
  if (create.data) {
    return <CreatedShare slug={create.data.slug} token={create.data.joinToken} groupName={create.variables.name} />;
  }

  const signedIn = Boolean(session.data);
  // Signed in with a name: there's nothing left to ask, so the details step creates.
  const accountName = signedIn ? session.data?.user.name : undefined;
  const askName = !accountName;
  const createInput = () => ({ ...toCreateInput(draft, timeZone()), ...(askName && { organizerName: draft.organizerName }) });
  const submitCreate = async () => {
    if (!signedIn) {
      const newKey = await signUp.mutateAsync(draft.organizerName.trim()).catch(() => null);
      if (!newKey) return;
      setKey(newKey);
      await session.refetch();
    }
    create.mutate(createInput());
  };
  const errorCode = create.error && appErrorCode(create.error) !== 'NAME_REQUIRED' && knownAppError(create.error, knownErrors);
  const stepNumber = { details: 1, organizer: 2 }[step];

  return (
    <FlowPage
      eyebrow={<StepTrack step={stepNumber} total={2} />}
      title={t(`titles.${step}`)}
      description={step === 'details' ? t('intro') : undefined}
      headingRef={heading}
    >
      <Card className="py-[22px] [--box-radius:18px] [--card-spacing:18px]">
        <CardContent className="flex flex-col gap-6">
          {errorCode && (
            <Alert variant="danger">
              <AlertDescription>{t(`errors.${errorCode}`)}</AlertDescription>
            </Alert>
          )}
          {signUp.isError && (
            <Alert variant="danger">
              <AlertDescription>{tAuth('key.sign-up-failed')}</AlertDescription>
            </Alert>
          )}
          {step === 'details' && (
            <DetailsStep
              draft={draft}
              timeZone={timeZone()}
              onChange={update}
              submitLabel={t('details.next')}
              busy={create.isPending}
              onNext={accountName ? () => void submitCreate() : () => setStep('organizer')}
            />
          )}
          {step === 'organizer' && (
            <NameForm
              texts={{
                name: t('organizer.name'),
                nameHelp: t('organizer.name-help'),
                signedIn: t('organizer.signed-in', { email: session.data?.user.name ?? '' }),
                submit: t('create'),
              }}
              name={draft.organizerName}
              askName={askName}
              busy={signUp.isPending || create.isPending}
              onChange={(name) => update({ organizerName: name })}
              onSubmit={() => void submitCreate()}
            >
              <Button type="button" variant="neutral" size="lg" onClick={() => setStep('details')}>
                {t('organizer.back')}
              </Button>
            </NameForm>
          )}
        </CardContent>
      </Card>
    </FlowPage>
  );
};
