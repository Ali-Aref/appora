import type { Metadata } from 'next';
import { Badge } from '@appora/ui';
import { RtlLab } from '@/components/rtl-lab';

export const metadata: Metadata = {
  title: 'RTL lab',
  description: 'Arabic-script shaping, bidi and clipping investigation for the Appora renderer.',
};

export default function RtlLabPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-10">
      <div className="mb-6 max-w-3xl">
        <div className="flex items-center gap-2">
          <Badge variant="accent">S01-05</Badge>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
            Text pipeline feasibility
          </span>
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
          Arabic, Persian, Pashto and bidi text
        </h1>
        <p className="mt-2 text-[13px] leading-6 text-[var(--muted-foreground)]">
          Mixed-direction text is a renderer decision, not a localization-screen detail. This lab keeps
          the investigation visible while the pipeline is still easy to change.
        </p>
      </div>
      <RtlLab />
    </div>
  );
}
