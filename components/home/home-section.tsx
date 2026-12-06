import { cn } from '@/lib/utils';
import type { ComponentProps } from 'react';

/** A home page band: one column on phones (design/wichtelpost), 1200px wide on wide screens (design/wichtelpost-web). */
export const HomeSection = ({ className, children, ...props }: ComponentProps<'section'>) => (
  <section className={cn('mx-auto flex w-full max-w-xl flex-col gap-[18px] px-5 pb-10 lg:max-w-[1200px] lg:px-8', className)} {...props}>
    {children}
  </section>
);

/** A section's h2 and its lead. */
export const HomeSectionTitle = ({ id, title, lead }: { id: string; title: string; lead?: string }) => (
  <>
    <h2 id={id} className="text-[34px] leading-[1.05] lg:text-[44px] lg:leading-[1.02]">
      {title}
    </h2>
    {lead && <p className="text-base leading-normal font-semibold text-muted lg:text-lg">{lead}</p>}
  </>
);
