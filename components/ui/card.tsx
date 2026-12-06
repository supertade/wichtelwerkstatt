import * as React from 'react';

import { cn } from '@/lib/utils';

function Card({
  className,
  size = 'default',
  ...props
}: React.ComponentProps<'div'> & { size?: 'default' | 'sm' }) {
  return (
    <div
      data-slot="card"
      data-size={size}
      className={cn(
        'group/card flex flex-col shadow-(--card-shadow) bordered gap-(--card-spacing) py-(--card-spacing) bg-surface text-ink [--box-radius:16px] [--card-spacing:--spacing(5)] data-[size=sm]:[--card-spacing:--spacing(4)] [--card-shadow:var(--shadow-lg)] lg:[--card-shadow:6px_6px_0_var(--color-outline)] lg:data-[size=default]:[--card-spacing:26px]',
        className,
      )}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        '@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 px-(--card-spacing) has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-(--card-spacing)',
        className,
      )}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-title"
      className={cn('text-[22px] font-bold leading-tight', className)}
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-description"
      className={cn('text-sm text-muted', className)}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-content"
      className={cn('px-(--card-spacing)', className)}
      {...props}
    />
  );
}

function CardFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        'flex items-center px-(--card-spacing) [.border-t]:pt-(--card-spacing)',
        className,
      )}
      {...props}
    />
  );
}

/** Dashed rule edge to edge, between a card's head and its details. */
function CardDivider({ className, ...props }: React.ComponentProps<'hr'>) {
  return (
    <hr
      data-slot="card-divider"
      className={cn('w-full border-0 border-t-2 border-dashed border-tan', className)}
      {...props}
    />
  );
}

export {
  Card,
  CardDivider,
  CardHeader,
  CardFooter,
  CardTitle,
  CardDescription,
  CardContent,
};
