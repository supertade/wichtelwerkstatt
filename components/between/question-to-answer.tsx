import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { useTRPC, type RouterOutputs } from '@/lib/client/trpc';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useId, useState, type FormEvent } from 'react';
import type { EditionInput } from './edition-input';
import { useBetweenError } from './use-between-error';

type QuestionForMe = RouterOutputs['question']['forMe'][number];

/** A question from "your Santa" (no name) with an answer form, or the answer once sent. */
export const QuestionToAnswer = ({ input, question }: { input: EditionInput; question: QuestionForMe }) => {
  const t = useTranslations('between.for-you');
  const id = useId();
  const errorMessage = useBetweenError();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const answer = useMutation(
    trpc.question.answer.mutationOptions({
      onSettled: () => queryClient.invalidateQueries({ queryKey: trpc.question.forMe.pathKey() }),
    })
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    answer.mutate({ ...input, questionId: question.id, text });
  };

  return (
    <li className="flex flex-col gap-3.5 lg:gap-4">
      {question.forName && <span className="text-sm font-bold text-muted">{t('question-for', { name: question.forName })}</span>}
      <p className="self-start rounded-[16px_16px_16px_4px] border-(length:--border-width) border-outline bg-white px-4 py-3 font-hand text-[28px] leading-[1.1] lg:rounded-[18px_18px_18px_4px] lg:px-5 lg:py-3.5 lg:text-[34px] break-words whitespace-pre-line">
        {question.text}
      </p>
      {question.answer ? (
        <p className="self-end rounded-[16px_16px_4px_16px] border-(length:--border-width) border-outline bg-green px-4 py-3 font-bold break-words whitespace-pre-line text-white">
          {question.answer.text}
        </p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3.5 lg:gap-4">
          <Field className="lg:gap-4">
            <FieldLabel htmlFor={id} className="text-[15px] font-black lg:text-base lg:leading-[1.36]">
              {t('answer')}
            </FieldLabel>
            <Textarea
              id={id}
              required
              rows={3}
              maxLength={1000}
              placeholder={t('answer-placeholder')}
              className="min-h-16 border-(length:--border-width) border-outline lg:px-4 lg:py-3.5 lg:text-[17px] lg:leading-[1.36]"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </Field>
          {answer.error && <Alert variant="danger">{errorMessage(answer.error)}</Alert>}
          <Button type="submit" className="w-fit lg:h-[52px] lg:px-6 lg:text-[17px]" disabled={answer.isPending}>
            {t('answer-submit')}
          </Button>
        </form>
      )}
    </li>
  );
};
