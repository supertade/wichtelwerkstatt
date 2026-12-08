import { LogoAnimation } from '@/components/logo-animation/logo-animation';
import { cn } from '@/lib/utils';
import Link from 'next/link';

/**
 * `large`: the public pages' wordmark, a little bigger on wide screens (design/wichtelpost-web). A little smaller
 * below 360 px, so the button next to it still fits on a 320 px phone.
 */
export const LogoLink = ({ href, large = false }: { href: string; large?: boolean }) => (
  <Link href={href} prefetch={false} className="mr-auto flex min-h-11 items-center gap-2 text-ink no-underline lg:gap-2.5">
    <LogoAnimation variant="hover" className="size-10 max-[359px]:size-9 lg:size-[46px]" />
    <span className={cn('font-heading text-2xl max-[359px]:text-[21px]', large ? 'lg:text-[30px]' : 'lg:text-[28px]')}>Wichtelpost</span>
  </Link>
);
