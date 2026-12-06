import type { Metadata } from 'next';
import { Badge } from '@appora/ui';
import { ArrowRight, Crop, Ruler, ShieldCheck, Smartphone } from 'lucide-react';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Free screenshot tools',
  description:
    'Validate screenshot dimensions, convert PNG/JPEG/WebP and make device mockups locally in your browser.',
  alternates: { canonical: '/tools' },
};

const tools = [
  {
    href: '/tools/validator',
    icon: Ruler,
    title: 'Screenshot dimension validator',
    body: 'Check a capture against current App Store and Google Play target sizes, inspect aspect-ratio warnings and resize to an exact accepted output.',
  },
  {
    href: '/tools/convert',
    icon: Crop,
    title: 'PNG / JPEG converter and compressor',
    body: 'Convert between PNG, JPEG and WebP, tune quality, scale the image and compare the payload size before downloading.',
  },
  {
    href: '/tools/mockup',
    icon: Smartphone,
    title: 'Device mockup maker',
    body: 'Place a real app capture inside the same original-vector device frames and shared renderer used by the studio.',
  },
];

export default function ToolsPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-12">
      <div className="max-w-3xl">
        <Badge variant="accent" className="gap-1">
          <ShieldCheck aria-hidden className="size-3" /> Local processing
        </Badge>
        <h1 className="mt-4 text-balance text-4xl font-semibold tracking-[-0.04em] text-[var(--foreground)] sm:text-5xl">
          Free screenshot tools that do not upload your files.
        </h1>
        <p className="mt-4 text-[15px] leading-7 text-[var(--muted-foreground)]">
          Every tool runs in the browser tab. Source captures are decoded locally and never sent to
          Appora or a third-party service. Dimension rules come from the same versioned registry
          used by export validation.
        </p>
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {tools.map((tool) => (
          <Link
            key={tool.href}
            href={tool.href}
            className="group rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] transition-colors hover:border-[var(--border-strong)]"
          >
            <tool.icon aria-hidden className="size-5 text-[var(--accent)]" />
            <h2 className="mt-4 text-[14px] font-semibold text-[var(--foreground)]">
              {tool.title}
            </h2>
            <p className="mt-2 text-[12px] leading-6 text-[var(--muted-foreground)]">{tool.body}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)]">
              Open tool <ArrowRight aria-hidden className="size-3" />
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 text-[11px] leading-5 text-[var(--muted-foreground)]">
        These utilities are a convenience layer, not a submission guarantee. Always confirm the
        current requirements in App Store Connect and Play Console.{' '}
        <Link href="/store-sizes" className="text-[var(--accent)] hover:underline">
          Read the source-backed size reference
        </Link>
        .
      </div>
    </div>
  );
}
