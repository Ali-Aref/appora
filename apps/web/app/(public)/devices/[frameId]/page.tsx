import type { Metadata } from 'next';
import { Badge, Panel, PanelBody } from '@appora/ui';
import { ArrowLeft, Check, Layers3, Smartphone } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArtboardThumbnail } from '@/components/studio/artboard-thumbnail';
import { devicePreviewDocument } from '@/lib/public/device-preview';
import { getPublicDevice } from '@/lib/server/services/public-site';

type Params = { frameId: string };

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { frameId } = await params;
  const device = await getPublicDevice(frameId);
  if (!device) return { title: 'Device frame not found', robots: { index: false } };
  return {
    title: `${device.name} frame`,
    description: `${device.platform} ${device.family} original-vector frame with ${device.screen.width}×${device.screen.height} screen geometry, capture presets and licensing.`,
    alternates: { canonical: `/devices/${device.frameId}` },
    openGraph: {
      title: `${device.name} · Appora device frame`,
      description: `${device.platform} ${device.family} frame with versioned geometry and store presets.`,
      url: `/devices/${device.frameId}`,
    },
  };
}

export default async function PublicDeviceDetailPage({ params }: { params: Promise<Params> }) {
  const { frameId } = await params;
  const device = await getPublicDevice(frameId);
  if (!device) notFound();
  const styles = ['realistic', 'minimal', 'clay', 'frameless'] as const;

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-10">
      <Link
        href="/devices"
        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
      >
        <ArrowLeft aria-hidden className="size-3" /> All devices
      </Link>

      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">{device.platform}</Badge>
            <Badge variant="outline">{device.family}</Badge>
            <Badge variant="outline">geometry v{device.version}</Badge>
            {device.metadataVersion ? (
              <Badge variant="outline">metadata v{device.metadataVersion}</Badge>
            ) : null}
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-[var(--foreground)]">
            {device.name}
          </h1>
          <p className="mt-2 max-w-2xl text-[13px] leading-6 text-[var(--muted-foreground)]">
            Original vector geometry with a {device.screen.width} × {device.screen.height} screen
            mask. Switch presentation styles without changing the capture binding. Existing projects
            pin the geometry version recorded in their design document.
          </p>
        </div>
        <Badge variant="outline" className="gap-1">
          <Layers3 aria-hidden className="size-3" /> {device.styles.length} presentations
        </Badge>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {styles.map((style) => {
          const preview = devicePreviewDocument(device.frameId, style);
          return (
            <Panel key={style}>
              <PanelBody className="flex flex-col items-center">
                <div className="flex h-[270px] items-center justify-center">
                  {preview ? (
                    <ArtboardThumbnail
                      document={preview.document}
                      index={0}
                      assets={preview.assets}
                      maxWidth={150}
                      maxHeight={260}
                      alt={`${device.name} ${style} presentation`}
                    />
                  ) : null}
                </div>
                <p className="mt-2 text-[11px] font-medium capitalize text-[var(--foreground)]">
                  {style}
                </p>
              </PanelBody>
            </Panel>
          );
        })}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <Panel>
          <PanelBody>
            <h2 className="text-[13px] font-semibold text-[var(--foreground)]">Store presets</h2>
            <p className="mt-1 text-[11px] leading-5 text-[var(--muted-foreground)]">
              Capture and output sizes mapped to this frame. Store rules are versioned separately in
              the public store reference.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-[11px]">
                <thead className="text-[9px] uppercase tracking-wide text-[var(--subtle-foreground)]">
                  <tr>
                    <th className="px-2 py-2">Preset</th>
                    <th className="px-2 py-2">Capture</th>
                    <th className="px-2 py-2">Store key</th>
                    <th className="px-2 py-2">Targets</th>
                  </tr>
                </thead>
                <tbody>
                  {device.presets.map((preset) => (
                    <tr key={preset.id} className="border-t border-[var(--border)]">
                      <td className="px-2 py-2 font-medium text-[var(--foreground)]">
                        {preset.name}
                      </td>
                      <td className="px-2 py-2 font-mono">
                        {preset.capture.width}×{preset.capture.height}
                      </td>
                      <td className="px-2 py-2 font-mono text-[10px] text-[var(--muted-foreground)]">
                        {preset.storeKeys.join(', ')}
                      </td>
                      <td className="px-2 py-2 text-[10px] text-[var(--muted-foreground)]">
                        {preset.storeTargets.length} targets
                      </td>
                    </tr>
                  ))}
                  {device.presets.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-2 py-4 text-[var(--muted-foreground)]">
                        This frame is not mapped to a store preset.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelBody className="space-y-3 text-[11px] leading-5">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--subtle-foreground)]">
                Licensing
              </p>
              <p className="mt-1 text-[var(--foreground)]">{device.licensing.license}</p>
              <p className="text-[var(--muted-foreground)]">{device.licensing.note}</p>
              <p className="mt-1 flex items-center gap-1 text-[var(--muted-foreground)]">
                <Check aria-hidden className="size-3 text-[var(--success)]" />
                {device.licensing.attributionRequired
                  ? 'Attribution required'
                  : 'No attribution required'}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--subtle-foreground)]">
                Artwork notes
              </p>
              <p className="mt-1 text-[var(--muted-foreground)]">{device.notes}</p>
            </div>
            <div className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3">
              <p className="flex items-center gap-1.5 font-medium text-[var(--foreground)]">
                <Smartphone aria-hidden className="size-3.5" /> Body geometry
              </p>
              <p className="mt-1 font-mono text-[10px] text-[var(--muted-foreground)]">
                {device.body.width} × {device.body.height}
              </p>
            </div>
            <Link
              href="/store-sizes"
              className="inline-block font-medium text-[var(--accent)] hover:underline"
            >
              Open the store size reference →
            </Link>
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}
