import { TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { Heart, LayoutGrid, Mail, StickyNote, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { GroupTab } from './use-group-tab';

const icons = { overview: LayoutGrid, giftee: Mail, boards: StickyNote, wishlist: Heart, people: Users };
const columns = ['', 'grid-cols-1', 'grid-cols-2', 'grid-cols-3', 'grid-cols-4', 'grid-cols-5'];

/**
 * The group home's tabs as tiles (design/wichtelpost): the active one green and tilted. `counts`: a gold
 * circle on the tile, e.g. my wishes in this group; none for 0. `done`: the wishlist tab holds everyone's lists.
 */
export const GroupTabBar = ({ tabs, counts = {}, done = false }: { tabs: readonly GroupTab[]; counts?: Partial<Record<GroupTab, number>>; done?: boolean }) => {
  const t = useTranslations('group.tabs');

  return (
    <TabsList aria-label={t('label')} variant="tiles" className={cn('w-full lg:flex lg:w-auto lg:flex-wrap lg:justify-start lg:gap-3', columns[tabs.length])}>
      {tabs.map((tab) => {
        const Icon = icons[tab];
        return (
          <TabsTrigger
            key={tab}
            value={tab}
            id={`group-tab-${tab}`}
            className="h-16 flex-col gap-0.5 rounded-lg border-(length:--border-width) border-outline bg-surface px-1 text-xs leading-tight font-black whitespace-normal text-ink data-active:-rotate-2 data-active:bg-green data-active:text-white data-active:shadow-md [&_svg]:size-5! lg:h-[50px] lg:flex-none lg:flex-row lg:gap-2 lg:px-5 lg:text-base lg:whitespace-nowrap lg:data-active:-rotate-[1.5deg] lg:[&_svg]:hidden"
          >
            <Icon aria-hidden="true" strokeWidth={2.2} />
            {t(done && tab === 'wishlist' ? 'wishlists' : tab)}
            {Boolean(counts[tab]) && (
              <span className="absolute -top-2.5 -right-1.5 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-outline bg-gold px-1 text-xs font-black text-ink lg:static lg:size-[26px] lg:min-w-[26px] lg:px-0 lg:text-[13px]">
                {counts[tab]}
              </span>
            )}
          </TabsTrigger>
        );
      })}
    </TabsList>
  );
};
