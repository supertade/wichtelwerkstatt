'use client';

import { Switch as SwitchPrimitive } from '@base-ui/react/switch';

import * as React from 'react';

import { cn } from '@/lib/utils';

function Switch({
  className,
  size = 'default',
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & {
  size?: 'sm' | 'default';
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        // ::after widens the hit area to 44px (50: tap targets) without changing the look.
        'peer relative inline-flex shrink-0 cursor-pointer items-center after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[\'\'] rounded-full border-(length:--border-width) border-outline transition-colors data-disabled:cursor-not-allowed data-disabled:border-dashed data-disabled:bg-page data-checked:candy data-unchecked:bg-tan-light',
        size === 'default' && 'h-9 w-16',
        size === 'sm' && 'h-5 w-9',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          'pointer-events-none block rounded-full bg-white border-(length:--border-width) border-outline transition-transform data-checked:bg-gold data-unchecked:translate-x-1',
          size === 'default' && 'size-6 data-checked:translate-x-8',
          size === 'sm' && 'h-3 w-3 data-checked:translate-x-4',
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
