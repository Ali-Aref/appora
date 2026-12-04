import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from './utils';

const styles = {
  info: {
    container: 'border-[var(--info)]/25 bg-[var(--info-soft)] text-[var(--info)]',
    icon: Info,
  },
  success: {
    container: 'border-[var(--success)]/25 bg-[var(--success-soft)] text-[var(--success)]',
    icon: CheckCircle2,
  },
  warning: {
    container: 'border-[var(--warning)]/25 bg-[var(--warning-soft)] text-[var(--warning)]',
    icon: AlertTriangle,
  },
  danger: {
    container: 'border-[var(--danger)]/25 bg-[var(--danger-soft)] text-[var(--danger)]',
    icon: XCircle,
  },
} as const;

export type AlertProps = HTMLAttributes<HTMLDivElement> & {
  variant?: keyof typeof styles;
  title?: string;
  children?: ReactNode;
};

export function Alert({ className, variant = 'info', title, children, ...props }: AlertProps) {
  const style = styles[variant];
  const Icon = style.icon;
  return (
    <div
      role={variant === 'danger' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-lg border p-3 text-sm', style.container, className)}
      {...props}
    >
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 space-y-1">
        {title ? <p className="font-medium text-[var(--foreground)]">{title}</p> : null}
        {children ? (
          <div className="text-[13px] leading-5 text-[var(--muted-foreground)]">{children}</div>
        ) : null}
      </div>
    </div>
  );
}
