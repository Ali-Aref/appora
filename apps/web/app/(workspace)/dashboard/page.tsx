import type { Metadata } from 'next';
import { Badge, Button, Panel, PanelBody, PanelDescription, PanelHeader, PanelTitle } from '@appora/ui';
import { ArrowRight, Boxes, Check, FolderPlus, Sparkles, Upload } from 'lucide-react';
import Link from 'next/link';
import { DashboardShell } from '@/components/dashboard-shell';
import { FixturePreview } from '@/components/fixture-preview';

export const metadata: Metadata = {
  title: 'Workspace overview',
};

const nextUp = [
  'Create an account and a private workspace',
  'Create apps and projects backed by PostgreSQL',
  'Upload real PNG/JPEG captures with dimensions and thumbnails',
  'Edit the starter layout, autosave revisions and export a PNG',
];

export default function DashboardPage() {
  return (
    <DashboardShell user={null} workspace={null}>
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="accent">Sprint 01 shell</Badge>
            <span className="text-[11px] text-[var(--muted-foreground)]">No account data yet</span>
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
            Workspace overview
          </h1>
          <p className="mt-2 max-w-2xl text-[13px] leading-6 text-[var(--muted-foreground)]">
            This responsive dashboard shell is the frame Sprint 02 fills with real workspaces, apps and
            projects. Nothing on this page is pretending to be persisted data.
          </p>
        </div>
        <Button asChild variant="secondary">
          <Link href="/studio">
            Open studio demo <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Workspaces arrive in Sprint 02</PanelTitle>
              <PanelDescription>
                Authentication, ownership and project persistence are the next vertical slice.
              </PanelDescription>
            </div>
            <Badge variant="outline">S02</Badge>
          </PanelHeader>
          <PanelBody>
            <ul className="space-y-3">
              {nextUp.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-[13px] leading-6 text-[var(--muted-foreground)]">
                  <span className="mt-1 grid size-4 shrink-0 place-items-center rounded-full border border-[var(--border)]">
                    <Check aria-hidden className="size-2.5 text-[var(--subtle-foreground)]" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {[
                { icon: FolderPlus, label: 'Apps' },
                { icon: Upload, label: 'Captures' },
                { icon: Boxes, label: 'Revisions' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-lg border border-dashed border-[var(--border-strong)] px-3 py-4 text-center"
                >
                  <item.icon aria-hidden className="mx-auto size-4 text-[var(--subtle-foreground)]" />
                  <p className="mt-2 text-[11px] text-[var(--muted-foreground)]">{item.label}</p>
                </div>
              ))}
            </div>
          </PanelBody>
        </Panel>

        <Panel className="overflow-hidden">
          <PanelHeader>
            <div>
              <PanelTitle>Renderer demo project</PanelTitle>
              <PanelDescription>Real canvas output from synthetic fixtures.</PanelDescription>
            </div>
            <Badge variant="warning">Demo data</Badge>
          </PanelHeader>
          <PanelBody className="grid grid-cols-[110px_1fr] items-center gap-5">
            <FixturePreview
              fixtureId="phone"
              scale={0.085}
              label="Phone fixture preview"
              className="overflow-hidden rounded-xl border border-[var(--border)]"
            />
            <div>
              <p className="text-[13px] font-medium text-[var(--foreground)]">Fitness · phone</p>
              <p className="mt-1 text-[11px] leading-5 text-[var(--muted-foreground)]">
                1290 × 2796. Includes a device mask, capture, gradients, wrapped text and pinned fonts.
              </p>
              <Button asChild size="sm" variant="secondary" className="mt-3">
                <Link href="/studio">
                  <Sparkles aria-hidden /> Open in studio
                </Link>
              </Button>
            </div>
          </PanelBody>
        </Panel>
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[
          {
            title: 'Design system',
            body: 'Tokens, components, themes and focus states are ready for product flows.',
            href: '/design-system',
            cta: 'Review components',
          },
          {
            title: 'Render lab',
            body: 'Inspect exact-size renders for phone, tablet, panorama and RTL fixtures.',
            href: '/lab/render/phone',
            cta: 'Open render lab',
          },
          {
            title: 'Feasibility notes',
            body: 'Read the renderer decision, measurements and unresolved risks.',
            href: '/docs',
            cta: 'Read documentation',
          },
        ].map((card) => (
          <Panel key={card.title}>
            <PanelBody className="flex h-full flex-col">
              <p className="text-[13px] font-semibold text-[var(--foreground)]">{card.title}</p>
              <p className="mt-1.5 flex-1 text-[12px] leading-5 text-[var(--muted-foreground)]">
                {card.body}
              </p>
              <Link
                href={card.href}
                className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--accent)] outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
              >
                {card.cta} <ArrowRight aria-hidden className="size-3" />
              </Link>
            </PanelBody>
          </Panel>
        ))}
      </div>
    </DashboardShell>
  );
}
