import { Card, CardContent } from '@/components/ui/card';
import { authClient } from '@/lib/client/auth';
import { useTRPC } from '@/lib/client/trpc';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useErrorMessage } from './use-error-message';
import { useWishMutations } from './use-wish-mutations';
import { emptyDraft } from './wish-draft';
import { clearStoredWishDraft, WishForm } from './wish-form';
import { isActiveGroup, WishGroupsPicker } from './wish-groups';

/**
 * "Add a wish", as a card on top of the list. In a group (`groupSlug`) the wish shows in that group only;
 * on /wishlist, in the active groups ticked, all of them by default.
 * With an `empty` wishlist the card is the empty state.
 */
export const AddWish = ({ groupSlug, empty = false }: { groupSlug?: string; empty?: boolean }) => {
  const t = useTranslations('wishlist');
  const errorMessage = useErrorMessage();
  const { create } = useWishMutations();
  const groups = useQuery({ ...useTRPC().account.groups.queryOptions(), enabled: !groupSlug });
  // A new key remounts an empty form after a save.
  const [formKey, setFormKey] = useState(0);
  // Undefined until the first tick: all active groups.
  const [picked, setPicked] = useState<string[]>();
  const activeSlugs = (groups.data ?? []).filter(isActiveGroup).map(({ slug }) => slug);
  // A group ticked earlier may have ended since (done, white elephant, archived).
  const shownIn = picked ? picked.filter((slug) => activeSlugs.includes(slug)) : activeSlugs;
  const groupSlugs = groupSlug ? [groupSlug] : shownIn;
  // Per person: on a shared tablet nobody finds someone else's half-written wish.
  const userId = authClient.useSession().data?.user.id;
  const storageKey = userId && `wichtelpost:wish-draft:${userId}:${groupSlug ?? 'wishlist'}`;
  const toggle = (slug: string, checked: boolean) =>
    setPicked(checked ? [...shownIn, slug] : shownIn.filter((other) => other !== slug));

  return (
    <Card size="sm" className="relative mt-3 pt-[22px] pb-[18px] [--card-spacing:18px]">
      {/* A strip of tape holding the note (design/wichtelpost). */}
      <span aria-hidden="true" className="absolute -top-3.5 left-1/2 h-[26px] w-[110px] -translate-x-1/2 -rotate-3 bg-gold/85" />
      <CardContent className="flex flex-col gap-3">
        {empty ? (
          <div>
            <h2 className="font-sans text-xl font-black">{t('empty-title')}</h2>
            <p className="font-bold text-muted">{t('empty-hint')}</p>
          </div>
        ) : (
          <h2 className="sr-only">{t('add-title')}</h2>
        )}
        <WishForm
          key={formKey}
          compact
          initial={emptyDraft}
          // After a save, continue in the title field.
          autoFocus={formKey > 0}
          submitLabel={t('form.add')}
          // On /wishlist, needs account.groups: it holds the default groups.
          busy={create.isPending || (!groupSlug && !groups.isSuccess)}
          error={create.error ? errorMessage(create.error) : groups.error ? errorMessage(groups.error) : undefined}
          storageKey={storageKey || undefined}
          onSubmit={(input) =>
            create.mutate(
              { ...input, groupSlugs },
              {
                onSuccess: () => {
                  if (storageKey) clearStoredWishDraft(storageKey);
                  setFormKey((key) => key + 1);
                },
              }
            )
          }
        >
          {!groupSlug && <WishGroupsPicker shownIn={shownIn} onChange={toggle} />}
        </WishForm>
      </CardContent>
    </Card>
  );
};
