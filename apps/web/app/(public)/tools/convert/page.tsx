import type { Metadata } from 'next';
import { Badge } from '@appora/ui';
import { ChevronLeft, Crop } from 'lucide-react';
import Link from 'next/link';
import { ImageConverter } from '@/components/tools/image-converter';

export const metadata: Metadata = {
  title: 'PNG / JPEG converter and compressor',
  description:
    'Convert and compress PNG, JPEG and WebP images locally in your browser with a live size comparison.',
  alternates: { canonical: '/tools/convert' },
};

export default function ConverterToolPage() {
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
          <Crop aria-hidden className="size-3" /> Converter & compressor
        </Badge>
        <Badge variant="outline">local only</Badge>
      </div>
      <h1 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-[var(--foreground)]">
        Convert, scale and compress an image.
      </h1>
      <p className="mt-2 max-w-2xl text-[13px] leading-6 text-[var(--muted-foreground)]">
        PNG stays lossless; JPEG and WebP trade quality for a smaller payload. Source files are
        decoded in this tab and are never uploaded.
      </p>
      <div className="mt-8">
        <ImageConverter />
      </div>
    </div>
  );
}
