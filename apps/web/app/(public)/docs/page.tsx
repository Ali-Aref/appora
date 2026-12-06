import type { Metadata } from 'next';
import { Badge, Panel, PanelBody, PanelDescription, PanelHeader, PanelTitle } from '@appora/ui';
import { CheckCircle2, FileText, Terminal } from 'lucide-react';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Documentation',
  description:
    'Run Appora locally, browse the public template gallery and device reference, use the free screenshot tools and review the architecture decisions.',
  alternates: { canonical: '/docs' },
};

const commands = [
  ['pnpm install', 'Install the workspace and generate font/fixture assets.'],
  ['pnpm dev', 'Start the Next.js app at http://localhost:3000.'],
  ['pnpm lint && pnpm typecheck && pnpm test', 'Run static checks and unit tests.'],
  ['pnpm test:e2e', 'Run Playwright end-to-end and renderer parity tests.'],
  ['pnpm --filter @appora/worker render phone', 'Render one fixture with the headless worker.'],
  ['pnpm fixtures:goldens', 'Regenerate committed golden images.'],
  ['pnpm benchmark:renderer', 'Measure render time and memory for large fixtures.'],
  [
    'pnpm deps:up',
    'Start PostgreSQL, Redis and MinIO via Docker (optional locally; required for the BullMQ export path).',
  ],
];

export default function DocsPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-14">
      <div className="max-w-3xl">
        <Badge variant="accent">Sprint 10</Badge>
        <h1 className="mt-4 text-4xl font-semibold tracking-[-0.04em] text-[var(--foreground)]">
          Building Appora in the open
        </h1>
        <p className="mt-4 text-[15px] leading-7 text-[var(--muted-foreground)]">
          Appora is a browser-based screenshot studio built one reviewed sprint at a time. This page
          documents the current working increment: accounts, private workspaces, apps, projects,
          validated captures, autosaved revisions, ordered artboard sets, panorama layers,
          responsive device presets, reusable device variants, a reviewed template gallery, brand
          kits, a tagged asset library, versioned store validation, storefront previews,
          deterministic batch ZIP exports and a localization studio with stable string IDs, RTL
          shaping, localized captures and per-locale exports rendered by the shared browser/worker
          engine. Sprint 10 adds the public template gallery, device reference, store-size
          reference, local-only developer tools and a role-protected administration console with
          versioned specifications and an audit trail.
        </p>
      </div>

      <div className="mt-10 grid gap-5 lg:grid-cols-[1.4fr_0.8fr]">
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Local development</PanelTitle>
              <PanelDescription>
                pnpm is the only supported package manager. Never use npm or yarn.
              </PanelDescription>
            </div>
            <Badge variant="outline">Node 22+</Badge>
          </PanelHeader>
          <PanelBody>
            <ol className="space-y-3">
              {commands.map(([command, description]) => (
                <li key={command} className="grid gap-1 sm:grid-cols-[240px_1fr] sm:gap-4">
                  <code className="w-fit rounded bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--foreground)]">
                    {command}
                  </code>
                  <span className="text-[12px] leading-5 text-[var(--muted-foreground)]">
                    {description}
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-6 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3">
              <p className="flex items-center gap-2 text-[12px] font-medium text-[var(--foreground)]">
                <Terminal aria-hidden className="size-3.5 text-[var(--accent)]" />
                Worker CLI works without Redis
              </p>
              <p className="mt-1 text-[11px] leading-5 text-[var(--muted-foreground)]">
                Queue mode needs Redis, but the one-shot render command runs on any machine with the
                Playwright Chromium browser installed:
              </p>
              <code className="mt-2 block rounded bg-[var(--surface)] px-2 py-1.5 font-mono text-[10px] text-[var(--muted-foreground)]">
                pnpm --filter @appora/web exec playwright install chromium
              </code>
            </div>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>What is proven</PanelTitle>
              <PanelDescription>Verified by tests, not claims.</PanelDescription>
            </div>
          </PanelHeader>
          <PanelBody>
            <ul className="space-y-3">
              {[
                'Auth.js sessions and protected workspace routes',
                'Private PNG/JPEG uploads with signature and decode checks',
                'Apps, projects and immutable design revisions',
                'Debounced autosave with 409 revision conflicts',
                'Exact-dimension PNG export from persisted projects',
                'Responsive layout engine with anchors, relative sizes and text fitting',
                'Device variants with explicit overrides and reset-to-inherited',
                'Semantic capture slots with missing-capture warnings',
                'Forty-two reviewed multi-screen template sets with versioned instantiation',
                'Public gallery, device frame pages and source-backed store-size reference',
                'Browser-local dimension, conversion and mockup tools',
                'Platform administrator roles, versioned store specifications and an audit trail',
                'Brand kits with token bindings, one-click application and preserved local overrides',
                'Asset folders, tags, safe SVG rasterization and duplicate detection',
                'Shared browser/worker canvas renderer and versioned document schema',
              ].map((item) => (
                <li
                  key={item}
                  className="flex gap-2 text-[12px] leading-5 text-[var(--muted-foreground)]"
                >
                  <CheckCircle2
                    aria-hidden
                    className="mt-0.5 size-3.5 shrink-0 text-[var(--success)]"
                  />
                  {item}
                </li>
              ))}
            </ul>
          </PanelBody>
        </Panel>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Architecture decisions</PanelTitle>
              <PanelDescription>Recorded in docs/adr</PanelDescription>
            </div>
          </PanelHeader>
          <PanelBody className="space-y-3">
            {[
              ['ADR-0001', 'Monorepo, Next.js fullstack app and worker boundary'],
              ['ADR-0002', 'Canvas 2D shared renderer and headless Chromium'],
              ['ADR-0003', 'Engine-independent design document and migrations'],
              ['ADR-0004', 'Auth.js sessions, server-only authorization and storage boundaries'],
              [
                'ADR-0005',
                'Drizzle/PostgreSQL + PGlite fallback, private uploads and optimistic saves',
              ],
              ['ADR-0006', 'Editor interaction, recovery and transaction model'],
              ['ADR-0007', 'Ordered artboards, shared layers and panorama geometry'],
              ['ADR-0008', 'Device presets, responsive layout and variant resolution'],
              ['ADR-0009', 'Immutable templates, token-bound brand kits and safe asset library'],
              ['ADR-0010', 'Exact store dimensions and deterministic export planning'],
              ['ADR-0011', 'Localization studio, stable string IDs and RTL resolution'],
              ['ADR-0012', 'Release history, dependency hashes and local-only projects'],
              ['ADR-0013', 'Public site, versioned administration and audited support access'],
            ].map(([id, title]) => (
              <div key={id} className="flex gap-3">
                <Badge variant="outline" className="h-fit shrink-0 font-mono">
                  {id}
                </Badge>
                <p className="text-[12px] leading-5 text-[var(--muted-foreground)]">{title}</p>
              </div>
            ))}
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Fixtures</PanelTitle>
              <PanelDescription>Synthetic, non-sensitive, committed</PanelDescription>
            </div>
            <FileText aria-hidden className="size-4 text-[var(--muted-foreground)]" />
          </PanelHeader>
          <PanelBody className="space-y-3">
            {[
              ['phone', '1290 × 2796', 'Full store screenshot with capture and device mask'],
              ['tablet', '2048 × 2732', 'Tablet frame and capture fit'],
              ['panorama', '2 × 1290 × 2796', 'Shared coordinate space and seam continuity'],
              ['rtl', '1290 × 2796', 'Persian, Arabic, Pashto and mixed digits'],
              ['feature-matrix', '1600 × 2000', 'Every layer type and transform'],
              [
                'responsive',
                '1290 × 2796',
                'Layout constraints, variants and semantic capture slots',
              ],
            ].map(([id, size, description]) => (
              <div
                key={id}
                className="grid grid-cols-[90px_100px_1fr] items-start gap-2 text-[11px]"
              >
                <Link
                  href={`/lab/render/${id}`}
                  className="font-mono text-[var(--accent)] outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
                >
                  {id}
                </Link>
                <span className="font-mono tabular-nums text-[var(--muted-foreground)]">
                  {size}
                </span>
                <span className="leading-4 text-[var(--muted-foreground)]">{description}</span>
              </div>
            ))}
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}
