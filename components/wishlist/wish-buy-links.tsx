import type { WishLink } from '@/lib/schema/wish';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ExternalLink } from 'lucide-react';
import type { ReactElement } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { formatBudget } from '@/lib/format-budget';
import { shopName } from './shop-name';

/** The page's title, imported with the link, as a tooltip on its chip. */
const withLinkTitle = (title: string | undefined, link: ReactElement) =>
  title ? (
    <Tooltip>
      <TooltipTrigger render={link} />
      <TooltipContent>{title}</TooltipContent>
    </Tooltip>
  ) : (
    link
  );

/** "bol.com · € 33,75" per link. Links are http(s) only (schema) and tell shops nothing about us. */
export const WishBuyLinks = ({ links }: { links: WishLink[] }) => {
  const t = useTranslations('wishlist.item');
  const locale = useLocale();

  return (
    <ul className="flex flex-col items-start gap-1" aria-label={t('links')}>
      {links.map((link, index) => (
        <li key={`${index}-${link.url}`} className="min-w-0 max-w-full">
          {withLinkTitle(
            link.title,
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              className="inline-flex max-w-full items-center gap-1.5 text-[15px] font-black text-primary underline-offset-2 hover:underline"
            >
              <span className="min-w-0 truncate">{shopName(link.url)}</span>
              {link.price && <span className="font-bold text-ink">{formatBudget(link.price, locale)}</span>}
              <ExternalLink aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.6} />
              <span className="sr-only">{t('new-tab')}</span>
            </a>
          )}
        </li>
      ))}
    </ul>
  );
};
