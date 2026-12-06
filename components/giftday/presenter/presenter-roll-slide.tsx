import { Button } from '@/components/ui/button';
import { Dices } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { PresenterOrder } from './presenter-phase';

type PresenterRollSlideProps = { order: PresenterOrder; onPick: (memberId: string) => void; busy: boolean };

/** Dice (`unwrapPick`): the group rolls real dice, the presenter taps who's up. Only people with gifts left. */
export const PresenterRollSlide = ({ order, onPick, busy }: PresenterRollSlideProps) => {
  const t = useTranslations('giftday.present');
  const left = order.people.filter((person) => !person.done);

  return (
    <>
      <Dices aria-hidden="true" className="size-20 -rotate-12 text-primary sm:size-28" strokeWidth={1.6} />
      <h2 className="text-5xl font-extrabold sm:text-7xl">{t('roll-title')}</h2>
      <p className="text-xl text-muted sm:text-3xl">{t('roll-hint')}</p>
      <ul className="mt-4 flex max-w-6xl flex-wrap justify-center gap-4 sm:gap-6">
        {left.map((person) => (
          <li key={person.memberId}>
            <Button
              variant="neutral"
              disabled={busy}
              aria-label={t('roll-pick', { name: person.name })}
              onClick={() => onPick(person.memberId)}
              className="h-auto px-8 py-4 font-heading text-3xl shadow-brand sm:px-10 sm:py-5 sm:text-5xl"
            >
              {person.name}
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
};
