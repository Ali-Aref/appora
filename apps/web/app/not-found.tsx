import { Button } from '@appora/ui';
import { ArrowLeft, SearchX } from 'lucide-react';
import Link from 'next/link';
import { BrandWordmark } from '@/components/brand';

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center bg-[var(--background)] px-6">
      <div className="max-w-md text-center">
        <div className="flex justify-center">
          <BrandWordmark />
        </div>
        <SearchX aria-hidden className="mx-auto mt-10 size-8 text-[var(--subtle-foreground)]" />
        <h1 className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
          This page does not exist
        </h1>
        <p className="mt-2 text-[13px] leading-6 text-[var(--muted-foreground)]">
          The link may be outdated, or the fixture or project was removed. Nothing was silently
          redirected.
        </p>
        <Button asChild variant="secondary" className="mt-6">
          <Link href="/">
            <ArrowLeft aria-hidden /> Back to Appora
          </Link>
        </Button>
      </div>
    </div>
  );
}
