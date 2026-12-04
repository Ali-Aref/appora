import type { Metadata } from 'next';
import { Badge } from '@appora/ui';
import { DesignSystemShowcase } from '@/components/design-system-showcase';
import { ThemeToggle } from '@/components/theme-toggle';

export const metadata: Metadata = {
  title: 'Design system',
  description: 'Appora UI tokens, components and interaction states.',
};

export default function DesignSystemPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-14">
      <div className="flex flex-wrap items-start justify-between gap-6 border-b border-[var(--border)] pb-8">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2">
            <Badge variant="accent">S01-02</Badge>
            <span className="text-[11px] uppercase tracking-[0.16em] text-[var(--muted-foreground)]">
              Living reference
            </span>
          </div>
          <h1 className="mt-4 text-balance text-4xl font-semibold tracking-[-0.04em] text-[var(--foreground)]">
            The Appora design system
          </h1>
          <p className="mt-4 text-[15px] leading-7 text-[var(--muted-foreground)]">
            Neutral editor chrome, a restrained indigo accent and components that stay out of the way
            of the artwork. Every state below is interactive and works in both themes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--muted-foreground)]">Switch theme</span>
          <ThemeToggle />
        </div>
      </div>

      <div className="mt-10">
        <DesignSystemShowcase />
      </div>
    </div>
  );
}
