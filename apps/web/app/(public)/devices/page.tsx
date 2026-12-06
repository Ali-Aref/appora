import type { Metadata } from 'next';
import { Badge } from '@appora/ui';
import { ArrowRight, MonitorSmartphone, Smartphone } from 'lucide-react';
import Link from 'next/link';
import { ArtboardThumbnail } from '@/components/studio/artboard-thumbnail';
import { devicePreviewDocument } from '@/lib/public/device-preview';
import { listPublicDevices } from '@/lib/server/services/public-site';

export const metadata: Metadata = {
  title: 'Device frames',
  description:
    'Original-vector iPhone, Android, iPad and Android tablet frames with capture sizes, licensing and store-target mappings.',
  alternates: { canonical: '/devices' },
  openGraph: {
    title: 'Appora device frames',
    description:
      'Original-vector device frames with versioned licensing and store-target mappings.',
    url: '/devices',
  },
};

export const dynamic = 'force-dynamic';

export default async function PublicDevicesPage() {
  const devices = await listPublicDevices();
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-12">
      <div className="max-w-3xl">
        <Badge variant="accent" className="gap-1">
          <Smartphone aria-hidden className="size-3" /> {devices.length} base frames
        </Badge>
        <h1 className="mt-4 text-balance text-4xl font-semibold tracking-[-0.04em] text-[var(--foreground)] sm:text-5xl">
          Device frames that are drawn, not borrowed.
        </h1>
        <p className="mt-4 text-[15px] leading-7 text-[var(--muted-foreground)]">
          Every frame is original vector geometry with a versioned screen mask, body, cutout,
          buttons and licensing note. The same geometry renders in the browser, the worker and these
          public reference pages. No manufacturer artwork or trademarks are bundled.
        </p>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {devices.map((device) => {
          const preview = devicePreviewDocument(device.frameId);
          return (
            <article
              key={device.frameId}
              className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-sm)]"
            >
              <div className="flex h-[330px] items-center justify-center border-b border-[var(--border)] bg-[var(--surface-muted)] p-4">
                {preview ? (
                  <ArtboardThumbnail
                    document={preview.document}
                    index={0}
                    assets={preview.assets}
                    maxWidth={170}
                    maxHeight={300}
                    alt={`${device.name} device frame`}
                  />
                ) : null}
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[14px] font-semibold text-[var(--foreground)]">
                      {device.name}
                    </h2>
                    <p className="mt-0.5 text-[10px] uppercase tracking-wide text-[var(--subtle-foreground)]">
                      {device.platform} · {device.family} · v{device.version}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-[9px]">
                    {device.styleLabel}
                  </Badge>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
                  <div>
                    <dt className="text-[var(--subtle-foreground)]">Screen</dt>
                    <dd className="font-mono text-[11px] text-[var(--foreground)]">
                      {device.screen.width} × {device.screen.height}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--subtle-foreground)]">Capture</dt>
                    <dd className="font-mono text-[11px] text-[var(--foreground)]">
                      {device.presets[0]
                        ? `${device.presets[0].capture.width} × ${device.presets[0].capture.height}`
                        : '—'}
                    </dd>
                  </div>
                </dl>
                <p className="mt-2 line-clamp-2 text-[10px] leading-4 text-[var(--muted-foreground)]">
                  {device.licensing.license} · {device.licensing.note}
                </p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {device.presets.map((preset) => (
                    <span
                      key={preset.id}
                      className="rounded-full bg-[var(--surface-muted)] px-1.5 py-0.5 text-[9px] text-[var(--muted-foreground)]"
                    >
                      {preset.name}
                    </span>
                  ))}
                </div>
                <Link
                  href={`/devices/${device.frameId}`}
                  className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)] hover:underline"
                >
                  Frame details and styles <ArrowRight aria-hidden className="size-3" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      <div className="mt-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <p className="flex items-center gap-2 text-[12px] font-semibold text-[var(--foreground)]">
          <MonitorSmartphone aria-hidden className="size-4 text-[var(--accent)]" />
          Store presets are separate from visual frames
        </p>
        <p className="mt-2 max-w-3xl text-[12px] leading-6 text-[var(--muted-foreground)]">
          A store preset defines the capture size and validation rules. A visual frame can be
          changed between realistic, minimal, clay and frameless presentations without losing the
          capture binding. See the{' '}
          <Link href="/store-sizes" className="text-[var(--accent)] hover:underline">
            store size reference
          </Link>{' '}
          for accepted output dimensions.
        </p>
      </div>
    </div>
  );
}
