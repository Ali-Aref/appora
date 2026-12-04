import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from './utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-5 tracking-wide',
  {
    variants: {
      variant: {
        neutral:
          'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted-foreground)]',
        accent:
          'border-transparent bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]',
        success: 'border-transparent bg-[var(--success-soft)] text-[var(--success)]',
        warning: 'border-transparent bg-[var(--warning-soft)] text-[var(--warning)]',
        danger: 'border-transparent bg-[var(--danger-soft)] text-[var(--danger)]',
        outline: 'border-[var(--border-strong)] bg-transparent text-[var(--muted-foreground)]',
      },
    },
    defaultVariants: { variant: 'neutral' },
  },
);

export type BadgeProps = React.HTMLAttributes<HTMLSpanElement> &
  VariantProps<typeof badgeVariants>;

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
