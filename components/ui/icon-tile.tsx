import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

const tones = { 'primary-muted': 'bg-surface', yellow: 'bg-gold', mint: 'bg-green text-white', coral: 'bg-primary text-white' } as const;
export type Tone = keyof typeof tones;

/** A square pastel tile with an icon, the group home's card marker. Decorative. */
export const IconTile = ({ icon: Icon, tone, className }: { icon: LucideIcon; tone: Tone; className?: string }) => (
  <span aria-hidden="true" className={cn('grid size-10 shrink-0 place-items-center rounded-md border-2 border-outline text-ink', tones[tone], className)}>
    <Icon className="size-5" />
  </span>
);
