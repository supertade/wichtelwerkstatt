import { cn } from '@/lib/utils';
import { ChevronRight, Heart, Lock, Mail, MessageCircle, PackageCheck, PartyPopper, ShoppingBag, Shuffle, UserPlus, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { DashboardGroup } from './group-card';

type Todo = DashboardGroup['todos'][number];

const gold = 'bg-gold text-ink';
const red = 'bg-primary text-white';
const green = 'bg-green text-white';
const cream = 'bg-surface text-ink';

// Listed in this order: what's happening today first, set-up chores last. Tiles lean a little each.
const kinds: Record<Todo['kind'], { icon: LucideIcon; tone: string; hash?: string }> = {
  giftDay: { icon: PartyPopper, tone: red },
  question: { icon: MessageCircle, tone: gold },
  getGift: { icon: ShoppingBag, tone: red, hash: '#giftee' },
  joinRequests: { icon: UserPlus, tone: green },
  readyToDraw: { icon: Shuffle, tone: gold },
  readyToLockIn: { icon: Lock, tone: gold },
  draft: { icon: Mail, tone: cream },
  noWishes: { icon: Heart, tone: red, hash: '#wishlist' },
  markReceived: { icon: PackageCheck, tone: green },
};
const order = Object.keys(kinds);
const tilts = ['-rotate-4', 'rotate-3', '-rotate-2', 'rotate-4'];

/** Everything across my groups that needs me (design/wichtelpost: "Im Briefkasten"). Nothing when there's nothing. */
export const TodoList = ({ groups }: { groups: DashboardGroup[] }) => {
  const t = useTranslations('dashboard.todo');
  const todos = groups
    .flatMap((group) => group.todos.map((todo) => ({ todo, group })))
    .toSorted((a, b) => order.indexOf(a.todo.kind) - order.indexOf(b.todo.kind));

  if (todos.length === 0) return null;
  return (
    <section aria-labelledby="mailbox" className="flex flex-col gap-3.5 lg:gap-[18px]">
      <div className="flex items-center gap-2.5">
        <h2 id="mailbox" className="text-[28px] lg:text-[30px]">
          {t('title')}
        </h2>
        <span className="inline-flex h-8 min-w-8 rotate-8 items-center justify-center rounded-full border-(length:--border-width) border-outline bg-gold px-2 text-[15px] font-black lg:h-[34px] lg:min-w-[34px] lg:text-base">
          {todos.length}
        </span>
      </div>
      <ul className="flex flex-col rounded-3xl border-(length:--border-width) border-outline bg-surface shadow-lg lg:rounded-[18px]">
        {todos.map(({ todo, group }, index) => {
          const { icon: Icon, tone, hash = '' } = kinds[todo.kind];
          return (
            <li key={`${group.slug}-${todo.kind}`} className="border-b-2 border-dashed border-tan last:border-b-0">
              <Link href={`/g/${group.slug}${hash}`} className="flex items-center gap-3.5 px-4 py-3.5 text-ink no-underline lg:py-4">
                <span
                  aria-hidden="true"
                  className={cn('flex size-11 shrink-0 items-center justify-center rounded-md border-(length:--border-width) border-outline lg:size-[46px]', tone, tilts[index % tilts.length])}
                >
                  <Icon className="size-5" strokeWidth={2.4} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-px">
                  <span className="text-base font-black">{t(`${todo.kind}.text`, { count: ('count' in todo && todo.count) || 0 })}</span>
                  <span className="text-sm font-bold text-muted">{group.name}</span>
                </span>
                <ChevronRight aria-hidden="true" className="size-5 shrink-0 lg:hidden" strokeWidth={2.6} />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
