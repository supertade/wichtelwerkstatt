import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { useTRPC, type RouterOutputs } from '@/lib/client/trpc';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { AskQuestionForm } from './ask-question-form';
import type { EditionInput } from './edition-input';

/** Ask your giftee anonymously, in a dialog. When you look after your giftee, why there's no asking (or Psst!). */
export const AskQuestionButton = ({ input }: { input: EditionInput }) => {
  const t = useTranslations('between.ask');
  const trpc = useTRPC();
  const asked = useQuery(trpc.question.asked.queryOptions(input));
  const [open, setOpen] = useState(false);

  if (!asked.data) return null;
  const { giftee, answersOwnQuestions, canAsk } = asked.data;
  // Psst! is off for the same reason; this one line explains both.
  if (answersOwnQuestions) return <p className="col-span-2 text-sm font-bold text-muted lg:basis-full">{t('unanswerable', { name: giftee.name })}</p>;
  if (!canAsk) return null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="neutral" className="h-[50px] w-full px-2 text-[15px] lg:h-14 lg:w-auto lg:px-5 lg:text-base" />}>
        <MessageCircle aria-hidden="true" />
        {t('button')}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title', { name: giftee.name })}</DialogTitle>
          <DialogDescription>{t('intro', { name: giftee.name })}</DialogDescription>
        </DialogHeader>
        <AskQuestionForm input={input} gifteeName={giftee.name} onSent={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
};

type AskedQuestion = NonNullable<RouterOutputs['question']['asked']>['questions'][number];

const Thread = ({ questions, answerLabel }: { questions: AskedQuestion[]; answerLabel: string }) => {
  const t = useTranslations('between.ask');
  return (
    <ul className="flex flex-col gap-2.5 lg:gap-3">
      {questions.map((question) => (
        <li key={question.id} className="flex flex-col gap-2.5 lg:gap-3">
          <p className="max-w-[280px] self-end rounded-[16px_16px_4px_16px] border-(length:--border-width) border-outline bg-green px-4 py-3 font-bold break-words whitespace-pre-line text-white lg:max-w-[300px]">
            {question.text}
          </p>
          {question.answer ? (
            <p className="max-w-[280px] self-start rounded-[16px_16px_16px_4px] border-(length:--border-width) border-outline bg-white px-4 py-3 font-bold break-words whitespace-pre-line lg:max-w-[300px]">
              <span className="mb-0.5 block text-xs font-black tracking-[0.06em] text-muted uppercase">{answerLabel}</span>
              {question.answer.text}
            </p>
          ) : (
            <p className="self-start text-sm font-bold text-muted">{t('waiting')}</p>
          )}
        </li>
      ))}
    </ul>
  );
};

/** The questions you asked your giftee and their answers, inside the wishlist card. Nothing until you've asked one. */
export const SantaQuestions = ({ input, className }: { input: EditionInput; className?: string }) => {
  const t = useTranslations('between.ask');
  const trpc = useTRPC();
  const questions = useQuery(trpc.question.asked.queryOptions(input)).data?.questions ?? [];

  if (questions.length === 0) return null;
  return (
    <section className={cn('flex flex-col gap-3', className)}>
      <h3 className="mt-1 font-sans text-[17px] font-black">{t('asked-title')}</h3>
      <Thread questions={questions} answerLabel={t('answer-label')} />
    </section>
  );
};

/** The same as a card of its own, named for the giftee, who also labels the answers (design/wichtelpost-web). */
export const SantaQuestionsCard = ({ input, className }: { input: EditionInput; className?: string }) => {
  const t = useTranslations('between.ask');
  const trpc = useTRPC();
  const asked = useQuery(trpc.question.asked.queryOptions(input)).data;

  if (!asked || asked.questions.length === 0) return null;
  const firstName = asked.giftee.name.split(' ')[0];
  return (
    <Card className={cn('gap-3 lg:py-6 lg:data-[size=default]:[--card-spacing:22px]', className)}>
      <CardHeader className="gap-0">
        <h2 className="text-2xl lg:text-[26px] lg:leading-[1.47]">{t('asked-title-for', { name: firstName })}</h2>
      </CardHeader>
      <CardContent>
        <Thread questions={asked.questions} answerLabel={firstName} />
      </CardContent>
    </Card>
  );
};
