import { daysBetween, todayIn } from '@/lib/local-date';
import { ChevronDown, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { GroupCard, type DashboardGroup } from './group-card';
import { TodoList } from './todo-list';
import { UpNextCard } from './up-next-card';

const isPast = (group: DashboardGroup) => group.archived || group.edition?.status === 'done';

const giftDayOrder = (group: DashboardGroup) =>
  group.edition?.giftDay ? daysBetween(todayIn(group.edition.timeZone), group.edition.giftDay) : Infinity;

// Editions brought over from the old app have a year but no gift day.
const pastOrder = (group: DashboardGroup) => group.edition?.giftDay ?? String(group.edition?.year ?? '');

// Envelopes lean a little, alternating (design/wichtelpost).
const tilts = [-0.6, 0.5, -0.4, 0.6];

/** Signed-in home (design/wichtelpost, Meine Gruppen): the next gift day, the mailbox, my groups, past rounds. */
export const Dashboard = ({ groups }: { groups: DashboardGroup[] }) => {
  const t = useTranslations('dashboard');
  const [next, ...current] = groups.filter((group) => !isPast(group)).toSorted((a, b) => giftDayOrder(a) - giftDayOrder(b));
  const past = groups.filter(isPast).toSorted((a, b) => pastOrder(b).localeCompare(pastOrder(a)));

  const pastRounds = past.length > 0 && (
    <details className="group/past rounded-2xl border-(length:--border-width) border-outline bg-surface px-4 lg:px-5">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-base font-black lg:min-h-[58px] lg:text-[17px] [&::-webkit-details-marker]:hidden">
        {`${t('past')} (${past.length})`}
        <ChevronDown aria-hidden="true" className="size-5 transition-transform group-open/past:rotate-180" />
      </summary>
      <ul className="mb-4 flex flex-col gap-1">
        {past.map((group) => (
          <li key={group.slug}>
            <Link href={`/g/${group.slug}`} className="text-[15px] font-bold text-ink lg:text-base">
              {group.name}
              {group.edition && ` · ${group.edition.title}`}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );

  const groupsSection = current.length > 0 && (
    <section aria-labelledby="your-groups" className="flex flex-col gap-4 lg:gap-5">
      <h2 id="your-groups" className="text-[28px] lg:text-[34px]">
        {t('your-groups')}
      </h2>
      <ul className="flex flex-col gap-4 lg:grid lg:grid-cols-[repeat(auto-fill,minmax(300px,1fr))] lg:gap-6">
        {current.map((group, index) => (
          <li key={group.slug}>
            <GroupCard group={group} tilt={tilts[index % tilts.length]} />
          </li>
        ))}
        {/* Wide screens: a tile to start another round (design/wichtelpost-web); phones have the button under the greeting. */}
        <li className="hidden lg:block">
          <Link
            href="/new"
            className="flex h-full min-h-[150px] flex-col items-center justify-center gap-2 rounded-2xl border-(length:--border-width) border-dashed border-line text-[17px] font-black text-muted no-underline hover:bg-surface/60"
          >
            <span className="grid size-[52px] place-items-center rounded-full border-(length:--border-width) border-outline bg-gold text-ink">
              <Plus aria-hidden="true" className="size-[22px]" strokeWidth={2.8} />
            </span>
            {t('new-round')}
          </Link>
        </li>
      </ul>
      {pastRounds}
    </section>
  );
  // Phones: one column, the mailbox under the next gift day. Wide screens: the groups on the left, the mailbox beside them.
  return (
    <div className="flex flex-col gap-[34px] lg:flex-row lg:flex-wrap lg:items-start lg:gap-10">
      <div className="contents lg:flex lg:min-w-0 lg:flex-[999_1_560px] lg:flex-col lg:gap-10">
        {next && (
          <section aria-label={t('up-next')}>
            <UpNextCard group={next} />
          </section>
        )}
        <div className="order-1 lg:order-none">{groupsSection || pastRounds}</div>
      </div>
      <aside className="contents lg:flex lg:flex-[1_1_320px] lg:flex-col lg:gap-[18px]">
        <TodoList groups={groups} />
        <p className="hidden -rotate-[1.5deg] font-hand text-[26px] leading-[1.15] font-bold text-muted lg:mt-2 lg:block">
          {t('wishlist-tip')}{' '}
          <Link href="/wishlist" className="text-red-dark">
            {t('wishlist-tip-link')}
          </Link>
        </p>
      </aside>
    </div>
  );
};
