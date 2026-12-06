import type { Metadata } from 'next';
import { Badge } from '@appora/ui';
import { ChevronLeft, Ruler } from 'lucide-react';
import Link from 'next/link';
import { DimensionValidator } from '@/components/tools/dimension-validator';
import { listPublicStoreSpecifications } from '@/lib/server/services/store-specs-admin';

export const metadata: Metadata = {
  title: 'Screenshot dimension validator',
  description:
    'Validate a screenshot against current App Store and Google Play dimensions and resize it locally.',
  alternates: { canonical: '/tools/validator' },
};

export const dynamic = 'force-dynamic';

export default async function ValidatorToolPage() {
  const specifications = await listPublicStoreSpecifications();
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
          <Ruler aria-hidden className="size-3" /> Dimension validator
        </Badge>
        <Badge variant="outline">local only</Badge>
      </div>
      <h1 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-[var(--foreground)]">
        Is this screenshot the right size?
      </h1>
      <p className="mt-2 max-w-2xl text-[13px] leading-6 text-[var(--muted-foreground)]">
        Choose a store target, add a capture and Appora checks exact dimensions, aspect ratio, alpha
        and format expectations. Resize to an accepted output without uploading anything.
      </p>
      <div className="mt-8">
        <DimensionValidator specifications={specifications} />
      </div>
    </div>
  );
}
