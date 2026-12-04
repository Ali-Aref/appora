import { cn } from '@appora/ui';

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative grid size-8 place-items-center overflow-hidden rounded-[9px] bg-[var(--accent)] text-white shadow-[0_6px_18px_-8px_rgba(79,70,229,0.8)]',
        className,
      )}
    >
      <span className="absolute inset-x-2 top-2 h-[3px] rounded-full bg-white/85" />
      <span className="absolute inset-x-2 bottom-2 h-[3px] rounded-full bg-white/45" />
      <span className="size-2.5 rounded-[3px] border border-white/80" />
    </span>
  );
}

export function BrandWordmark({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <BrandMark />
      <span className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--foreground)]">
        Appora
      </span>
    </span>
  );
}
