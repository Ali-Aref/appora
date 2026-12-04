import Link from 'next/link';
import { BrandWordmark } from '@/components/brand';
import { ThemeToggle } from '@/components/theme-toggle';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <div className="relative hidden overflow-hidden border-r border-[var(--border)] bg-[#0B1020] lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(99,102,241,0.32),transparent_45%),radial-gradient(circle_at_80%_80%,rgba(34,211,238,0.18),transparent_42%)]" />
        <div className="absolute inset-0 dot-backdrop opacity-20" />
        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <Link href="/" className="inline-flex items-center gap-2.5 text-[15px] font-semibold">
            <span className="grid size-8 place-items-center rounded-[9px] bg-white/10 ring-1 ring-white/15">
              <span className="size-2.5 rounded-[3px] border border-white/80" />
            </span>
            Appora
          </Link>
          <blockquote className="max-w-md">
            <p className="text-3xl font-semibold leading-tight tracking-[-0.035em]">
              &ldquo;Screenshots are the first product review most people will ever read.&rdquo;
            </p>
            <p className="mt-5 text-sm leading-6 text-white/60">
              Appora treats them like interface work: real captures, precise dimensions, deliberate
              typography and no invented screens.
            </p>
          </blockquote>
          <p className="text-xs text-white/40">A browser-based studio. No desktop installer.</p>
        </div>
      </div>

      <div className="relative flex flex-col bg-[var(--background)]">
        <div className="flex h-16 items-center justify-between px-6">
          <Link href="/" className="lg:hidden">
            <BrandWordmark />
          </Link>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>
        <div className="grid flex-1 place-items-center px-6 pb-16">{children}</div>
      </div>
    </div>
  );
}
