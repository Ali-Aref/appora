import type { Metadata } from 'next';
import { Alert, Badge, Panel, PanelBody } from '@appora/ui';
import { ExternalLink, Ruler, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { listPublicStoreSpecifications } from '@/lib/server/services/store-specs-admin';

export const metadata: Metadata = {
  title: 'Store screenshot sizes',
  description:
    'Current App Store and Google Play screenshot sizes, accepted formats, transparency rules, counts and source links.',
  alternates: { canonical: '/store-sizes' },
  openGraph: {
    title: 'Store screenshot size reference',
    description:
      'Versioned App Store and Google Play screenshot dimensions, formats and source evidence.',
    url: '/store-sizes',
  },
};

export const dynamic = 'force-dynamic';

function formatBytes(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

export default async function StoreSizesPage() {
  const specifications = await listPublicStoreSpecifications();
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-12">
      <div className="max-w-3xl">
        <Badge variant="accent" className="gap-1">
          <Ruler aria-hidden className="size-3" /> Store size reference
        </Badge>
        <h1 className="mt-4 text-balance text-4xl font-semibold tracking-[-0.04em] text-[var(--foreground)] sm:text-5xl">
          Exact sizes, with the source beside them.
        </h1>
        <p className="mt-4 text-[15px] leading-7 text-[var(--muted-foreground)]">
          Appora keeps store rules in a versioned registry with verification dates and official
          source links. Validation is local and advisory; it cannot guarantee App Review or Play
          Store approval.
        </p>
      </div>

      <div className="mt-10 space-y-8">
        {specifications.map((specification) => (
          <Panel key={specification.id}>
            <PanelBody>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--foreground)]">
                    {specification.name}
                  </h2>
                  <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                    Registry {specification.version} · verified {specification.verifiedAt} ·{' '}
                    {specification.registrySource === 'administrator'
                      ? 'published by administrator'
                      : 'built-in registry'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="outline">{specification.maxScreenshots} max screenshots</Badge>
                  <Badge variant="outline">{specification.transparency} alpha</Badge>
                  {specification.screenshotFormats.map((format) => (
                    <Badge key={format} variant="outline">
                      {format.toUpperCase()}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-[11px]">
                  <thead className="text-[9px] uppercase tracking-wide text-[var(--subtle-foreground)]">
                    <tr>
                      <th className="px-2 py-2">Target</th>
                      <th className="px-2 py-2">Orientation</th>
                      <th className="px-2 py-2">Accepted size</th>
                      <th className="px-2 py-2">Count</th>
                      <th className="px-2 py-2">Formats</th>
                      <th className="px-2 py-2">Max file</th>
                      <th className="px-2 py-2">Appora preset</th>
                    </tr>
                  </thead>
                  <tbody>
                    {specification.targets.map((target) => {
                      const sizes =
                        target.sizeRule.mode === 'exact'
                          ? target.sizeRule.portrait.map((size) => `${size.width} × ${size.height}`)
                          : [
                              `${target.sizeRule.preferred.portrait.width} × ${target.sizeRule.preferred.portrait.height} preferred`,
                              `${target.sizeRule.minSide}–${target.sizeRule.maxSide} px sides · ≤ ${target.sizeRule.maxAspectRatio}× aspect`,
                            ];
                      return (
                        <tr key={target.id} className="border-t border-[var(--border)] align-top">
                          <td className="px-2 py-2">
                            <p className="font-medium text-[var(--foreground)]">{target.label}</p>
                            <p className="text-[9px] text-[var(--muted-foreground)]">
                              {target.displayGroup}
                              {target.required ? ' · required' : ''}
                            </p>
                          </td>
                          <td className="px-2 py-2 text-[var(--muted-foreground)]">
                            {target.sizeRule.mode === 'exact' ? 'Portrait / landscape' : 'Either'}
                          </td>
                          <td className="px-2 py-2 font-mono text-[10px] text-[var(--foreground)]">
                            {sizes.map((size) => (
                              <span key={size} className="block">
                                {size}
                              </span>
                            ))}
                          </td>
                          <td className="px-2 py-2 font-mono">
                            {target.count.min}–{target.count.max}
                          </td>
                          <td className="px-2 py-2 text-[var(--muted-foreground)]">
                            {target.formats.join(', ')}
                          </td>
                          <td className="px-2 py-2 font-mono">{formatBytes(target.maxBytes)}</td>
                          <td className="px-2 py-2 text-[10px] text-[var(--muted-foreground)]">
                            {target.devicePresetIds.length > 0
                              ? target.devicePresetIds.join(', ')
                              : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {specification.featureGraphic ? (
                <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-[11px] leading-5">
                  <p className="font-medium text-[var(--foreground)]">
                    {specification.featureGraphic.label} · {specification.featureGraphic.width} ×{' '}
                    {specification.featureGraphic.height}
                  </p>
                  <p className="text-[var(--muted-foreground)]">
                    {specification.featureGraphic.formats.join(', ')} ·{' '}
                    {specification.featureGraphic.transparency} alpha · max{' '}
                    {formatBytes(specification.featureGraphic.maxBytes)}
                  </p>
                </div>
              ) : null}

              <div className="mt-4 grid gap-3 text-[10px] leading-4 text-[var(--muted-foreground)] sm:grid-cols-2">
                <div>
                  <p className="font-semibold uppercase tracking-wide">Notes</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4">
                    {specification.notes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold uppercase tracking-wide">Sources</p>
                  <ul className="mt-1 space-y-1">
                    {specification.sources.map((source) => (
                      <li key={source.url}>
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
                        >
                          <ExternalLink aria-hidden className="size-3" />
                          {source.label}
                        </a>{' '}
                        · verified {source.verifiedAt}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </PanelBody>
          </Panel>
        ))}
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Alert variant="warning" title="Advisory validation only">
          Local checks cannot confirm store acceptance. Official store documentation and the review
          team remain authoritative.
        </Alert>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 text-[11px] leading-5 text-[var(--muted-foreground)]">
          <p className="flex items-center gap-1.5 font-medium text-[var(--foreground)]">
            <ShieldAlert aria-hidden className="size-3.5 text-[var(--warning)]" /> External checks
            outstanding
          </p>
          <p className="mt-1">
            No App Store Connect or Play Console test accounts were used. Use the public{' '}
            <Link href="/tools/validator" className="text-[var(--accent)] hover:underline">
              dimension validator
            </Link>{' '}
            to check a file against these rules locally.
          </p>
        </div>
      </div>
    </div>
  );
}
