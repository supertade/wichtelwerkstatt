import type { ReactNode } from 'react';

/** The cream bar on top with the red zigzag under it (design/wichtelpost; from lg 1200px wide as in wichtelpost-web). */
export const AppHeader = ({ children }: { children: ReactNode }) => (
  <header className="relative z-20 bg-surface">
    <div className="mx-auto flex min-h-17 max-w-xl items-center justify-between gap-3 px-[18px] py-3 lg:max-w-[1200px] lg:flex-wrap lg:gap-4 lg:px-8 lg:py-3.5">{children}</div>
    <div aria-hidden="true" className="zigzag absolute inset-x-0 -bottom-3" />
  </header>
);
