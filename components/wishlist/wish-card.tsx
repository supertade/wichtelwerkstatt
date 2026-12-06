import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { formatBudget } from '@/lib/format-budget';
import { cn } from '@/lib/utils';
import { useLocale, useTranslations } from 'next-intl';
import type { ComponentProps, ReactNode } from 'react';
import { LinkedText } from './linked-text';
import { WishBadges } from './wish-badges';
import { WishBuyLinks } from './wish-buy-links';
import type { WishView } from './wish-draft';
import { WishImage } from './wish-image';

/** Number colours down the list, then again (design/wichtelpost). */
const numberTones = ['bg-primary text-white', 'bg-gold text-ink', 'bg-green text-white', 'bg-surface text-ink'];
/** Each note sits a little crooked, alternating. */
export const wishTilts = ['-rotate-[0.8deg]', 'rotate-[0.6deg]', '-rotate-[0.4deg]', 'rotate-[0.7deg]'];

/** The wish's place in my order: a pin and a numbered circle. The sortable list makes the circle its drag handle. */
export const WishNumber = ({ position, className, ...props }: { position: number } & ComponentProps<'span'>) => (
  <span className="flex flex-col items-center gap-2">
    <span aria-hidden="true" className="size-3.5 rounded-full border-(length:--border-width) border-outline bg-page" />
    <span
      {...props}
      className={cn(
        'grid size-9 place-items-center rounded-full border-(length:--border-width) border-outline font-heading text-lg leading-none',
        numberTones[(position - 1) % numberTones.length],
        className
      )}
    >
      {position}
    </span>
  </span>
);

interface WishCardProps {
  wish: WishView;
  inBudget?: boolean;
  /** The wish's place in the owner's order. */
  position?: number;
  /** Replaces the plain number, e.g. one that is also a drag handle. */
  marker?: ReactNode;
  /** Status next to the badges, e.g. "Hidden here". */
  status?: ReactNode;
  /** Actions in the dashed bar under the wish: reorder, edit, got it. */
  children?: ReactNode;
  className?: string;
}

/**
 * One wish, read-only, the same for the owner and for Santas: number, title, badges, price in hand, notes,
 * shop links and the first link's picture. Everything renders as text (03 XSS).
 */
export const WishCard = ({ wish, inBudget, position, marker, status, children, className }: WishCardProps) => {
  const t = useTranslations('wishlist');
  const locale = useLocale();
  const picture = wish.links.find((link) => link.imageId);
  const price = [wish.price && t('item.about', { price: formatBudget(wish.price, locale) }), wish.variant].filter(Boolean).join(', ');
  const number = marker ?? (position !== undefined && <WishNumber position={position} />);

  return (
    <Card size="sm" className={cn('gap-0 py-0 shadow-lg [--box-radius:14px]', className)}>
      <div className="flex gap-3.5 px-(--card-spacing) pt-(--card-spacing) pb-[calc(var(--card-spacing)*0.75)]">
        {number}
        <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
          <h3 className="font-sans text-lg leading-tight font-black break-words">{wish.title}</h3>
          <WishBadges wish={wish} status={status} />
          {(price || inBudget) && (
            <p className="flex flex-wrap items-center gap-2">
              {price && <span className="font-hand text-[26px] leading-none font-bold text-green">{price}</span>}
              {inBudget && <Badge variant="green">{t('item.in-budget')}</Badge>}
            </p>
          )}
          {wish.description && (
            <p className="text-[15px] font-bold break-words whitespace-pre-line text-muted">
              <LinkedText text={wish.description} />
            </p>
          )}
          {wish.links.length > 0 && <WishBuyLinks links={wish.links} />}
        </div>
        {picture?.imageId && (
          <WishImage
            imageId={picture.imageId}
            alt={t('form.image-alt', { title: picture.title ?? wish.title })}
            size={128}
            className="size-20 shrink-0"
          />
        )}
      </div>
      {children && <div className="flex items-center justify-between border-t-2 border-dashed border-tan px-2 py-1.5">{children}</div>}
    </Card>
  );
};
