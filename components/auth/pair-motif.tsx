import type { PairMotif } from '@/lib/pairing';
import { cn } from '@/lib/utils';
import { Bell, CandyCane, Cookie, Gift, Snowflake, Star, TreePine, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

const icons: Record<PairMotif, LucideIcon> = {
  tree: TreePine,
  gift: Gift,
  star: Star,
  snowflake: Snowflake,
  bell: Bell,
  cookie: Cookie,
  'candy-cane': CandyCane,
};

/** A pairing motif (lib/pairing.ts): the picture both screens show, with its name for screen readers and to say aloud. */
export const PairMotifIcon = ({ motif, className }: { motif: PairMotif; className?: string }) => {
  const Icon = icons[motif];
  return <Icon aria-hidden="true" strokeWidth={2.25} className={cn('size-10', className)} />;
};

export const usePairMotifName = () => {
  const t = useTranslations('auth.motif');
  return (motif: PairMotif) => t(motif);
};
