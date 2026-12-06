import * as React from 'react';

import { cn } from '@/lib/utils';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'flex h-12 w-full min-w-0 rounded-lg border-2 border-control bg-white px-4 py-2 text-base font-bold text-ink file:border-0 file:bg-transparent file:text-sm file:font-bold placeholder:text-muted disabled:cursor-not-allowed disabled:border-dashed disabled:bg-page disabled:text-muted aria-invalid:border-danger focus-visible:border-focus focus-visible:shadow-[inset_0_0_0_1px_var(--color-focus)] focus-visible:outline-none',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
