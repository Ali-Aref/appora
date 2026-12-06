import type { Metadata } from 'next';
import { Badge } from '@appora/ui';
import { ChevronLeft, Smartphone } from 'lucide-react';
import Link from 'next/link';
import { MockupMaker } from '@/components/tools/mockup-maker';

export const metadata: Metadata = {
  title: 'Device mockup maker',
  description:
    'Place an app capture inside original-vector iPhone and Android device frames using the shared Appora renderer.',
  alternates: { canonical: '/tools/mockup' },
};

export default function MockupToolPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-10">
      <Link
        href="/tools"
        className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
      >
        <ChevronLeft aria-hidden className="size-3" /> All tools
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Badge variant="accent" className="gap-1">
          <Smartphone aria-hidden className="size-3" /> Device mockup maker
        </Badge>
        <Badge variant="outline">local only</Badge>
      </div>
      <h1 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-[var(--foreground)]">
        Put your capture in a real device frame.
      </h1>
      <p className="mt-2 max-w-2xl text-[13px] leading-6 text-[var(--muted-foreground)]">
        The mockup uses the same versioned frame geometry and shared canvas renderer as studio
        exports, so the result matches the editor rather than an approximate CSS overlay.
      </p>
      <div className="mt-8">
        <MockupMaker />
      </div>
    </div>
  );
}
