import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';

import * as React from 'react';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap text-base font-black gap-2 no-underline [--box-radius:12px] [&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0 disabled:pointer-events-none disabled:border-dashed disabled:bg-page disabled:text-muted disabled:shadow-none data-disabled:pointer-events-none data-disabled:border-dashed data-disabled:bg-page data-disabled:text-muted data-disabled:shadow-none',
  {
    variants: {
      variant: {
        default: 'text-white bg-primary bordered shadow-md pressable',
        green: 'text-white bg-green bordered shadow-md pressable',
        gold: 'text-ink bg-gold bordered shadow-md pressable',
        neutral: 'bg-surface text-ink bordered shadow-md pressable',
        danger: 'bg-primary text-white bordered shadow-md pressable',
        ghost:
          'bg-transparent text-ink border-2 border-transparent rounded-lg hover:bg-page disabled:border-transparent disabled:bg-transparent disabled:text-ink/30 data-disabled:border-transparent data-disabled:bg-transparent data-disabled:text-ink/30',
      },
      size: {
        default: 'h-12 px-5',
        // Small buttons stay 44px tall (50: tap targets).
        sm: 'h-11 px-4 text-[15px] [&_svg]:size-4',
        lg: 'h-14 px-6 text-lg [--box-radius:14px]',
        icon: 'size-11',
        'icon-sm': 'size-11 sm:size-9 [&_svg]:size-4',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

function Button({
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<typeof ButtonPrimitive> &
  VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      // Disabled while pending keeps focus on the button instead of dropping it to <body>.
      focusableWhenDisabled
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
