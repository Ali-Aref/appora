import type { Metadata } from 'next';
import { Badge, Button, Panel, PanelBody } from '@appora/ui';
import { ArrowLeft, ArrowRight, Check, Layers3, MonitorSmartphone, Smartphone } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArtboardThumbnail } from '@/components/studio/artboard-thumbnail';
import { getSessionUser } from '@/lib/server/session';
import { getPublicTemplate, listPublicTemplates } from '@/lib/server/services/public-site';

type Params = { slug: string };

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const template = await getPublicTemplate(slug);
  if (!template) return { title: 'Template not found', robots: { index: false } };
  return {
    title: `${template.name} template`,
    description: template.description,
    alternates: { canonical: `/templates/${template.slug}` },
    openGraph: {
      title: `${template.name} · Appora template`,
      description: template.description,
      url: `/templates/${template.slug}`,
      type: 'article',
    },
  };
}

export default async function PublicTemplateDetailPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const [template, user, all] = await Promise.all([
    getPublicTemplate(slug),
    getSessionUser(),
    listPublicTemplates(),
  ]);
  if (!template) notFound();
  const related = all
    .filter((candidate) => candidate.id !== template.id)
    .map((candidate) => ({
      candidate,
      score:
        (candidate.category === template.category ? 2 : 0) +
        candidate.tags.filter((tag) => template.tags.includes(tag)).length,
    }))
    .sort((a, b) => b.score - a.score || a.candidate.name.localeCompare(b.candidate.name))
    .slice(0, 3)
    .map((entry) => entry.candidate);

  const assets = Object.entries(template.preview).map(([id, url]) => ({
    id,
    originalName: id,
    width: 0,
    height: 0,
    contentUrl: url,
    thumbnailUrl: url,
  }));
  const useHref = user
    ? `/dashboard/templates?template=${encodeURIComponent(template.id)}`
    : `/sign-up?callbackUrl=${encodeURIComponent(`/dashboard/templates?template=${template.id}`)}`;

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-10">
      <Link
        href="/templates"
        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
      >
        <ArrowLeft aria-hidden className="size-3" /> All templates
      </Link>

      <div className="mt-5 grid gap-8 lg:grid-cols-[1.5fr_0.9fr]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">{template.category}</Badge>
            <Badge variant="outline">{template.style}</Badge>
            <Badge variant="outline">v{template.version}</Badge>
            <Badge variant="outline">{template.license} licence</Badge>
          </div>
          <h1 className="mt-4 text-balance text-4xl font-semibold tracking-[-0.04em] text-[var(--foreground)]">
            {template.name}
          </h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-7 text-[var(--muted-foreground)]">
            {template.description}
          </p>

          <div className="scrollbar-thin mt-8 flex gap-3 overflow-x-auto pb-3">
            {template.document.artboards.map((artboard, index) => (
              <div key={artboard.id} className="w-[168px] shrink-0">
                <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]">
                  <ArtboardThumbnail
                    document={template.document}
                    index={index}
                    assets={assets}
                    maxWidth={168}
                    maxHeight={364}
                    alt={`${template.name} ${artboard.name}`}
                  />
                </div>
                <p className="mt-1.5 truncate text-center text-[10px] text-[var(--muted-foreground)]">
                  {index + 1}. {artboard.name}
                </p>
              </div>
            ))}
          </div>

          <Panel className="mt-6">
            <PanelBody className="grid gap-4 sm:grid-cols-3">
              <div>
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--subtle-foreground)]">
                  <Layers3 aria-hidden className="size-3" /> Screens
                </p>
                <p className="mt-1 text-[13px] text-[var(--foreground)]">
                  {template.screenCount} ordered artboards
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--subtle-foreground)]">
                  <Smartphone aria-hidden className="size-3" /> Devices
                </p>
                <p className="mt-1 text-[13px] text-[var(--foreground)]">
                  {template.deviceFamilies.join(', ')}
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--subtle-foreground)]">
                  <MonitorSmartphone aria-hidden className="size-3" /> Stores
                </p>
                <p className="mt-1 text-[13px] text-[var(--foreground)]">
                  {template.platforms.join(', ')}
                </p>
              </div>
            </PanelBody>
          </Panel>

          <div className="mt-6">
            <h2 className="text-[15px] font-semibold text-[var(--foreground)]">What you get</h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {[
                'A real editable document, not a flattened mockup',
                'Ordered multi-screen artboards with shared typography tokens',
                'Original-vector device frames with capture fit policies',
                'Semantic capture slots ready for real app screenshots',
                'Store-aware dimensions, safe areas and export presets',
                'Brand-kit bindings and per-device variant overrides',
              ].map((item) => (
                <li
                  key={item}
                  className="flex gap-2 text-[12px] leading-5 text-[var(--muted-foreground)]"
                >
                  <Check aria-hidden className="mt-0.5 size-3.5 shrink-0 text-[var(--success)]" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {related.length > 0 ? (
            <div className="mt-8">
              <h2 className="text-[15px] font-semibold text-[var(--foreground)]">Related sets</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {related.map((item) => (
                  <Link
                    key={item.id}
                    href={`/templates/${item.slug}`}
                    className="group rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 transition-colors hover:border-[var(--border-strong)]"
                  >
                    <span
                      className="block h-20 rounded-md"
                      style={{
                        background: `linear-gradient(140deg, ${item.cover.background}, ${item.cover.surface})`,
                      }}
                    />
                    <p className="mt-2 truncate text-[12px] font-medium text-[var(--foreground)]">
                      {item.name}
                    </p>
                    <p className="text-[10px] text-[var(--muted-foreground)]">
                      {item.category} · {item.screenCount} screens
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Panel>
            <PanelBody className="space-y-4">
              <div>
                <p className="text-[12px] font-semibold text-[var(--foreground)]">
                  Use this template
                </p>
                <p className="mt-1 text-[11px] leading-5 text-[var(--muted-foreground)]">
                  {user
                    ? 'Choose an app and project name next. The template version stays immutable and sample captures are generated for your workspace.'
                    : 'Create a free workspace, choose an app and project name, then replace the labelled sample captures with real screenshots.'}
                </p>
              </div>
              <Button asChild size="lg" className="w-full">
                <Link href={useHref}>
                  {user ? 'Create a project from this set' : 'Start with this template'}
                  <ArrowRight aria-hidden />
                </Link>
              </Button>
              <Button asChild size="sm" variant="secondary" className="w-full">
                <Link href="/local">Try the local-only studio</Link>
              </Button>
              <div className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-[10px] leading-5 text-[var(--muted-foreground)]">
                <p className="font-medium text-[var(--foreground)]">Licence and provenance</p>
                <p className="mt-1">
                  {template.license === 'original'
                    ? 'Original Appora artwork and layout. Device frames are generic vector geometry with no manufacturer assets.'
                    : `Licence: ${template.license}.`}
                </p>
                <p className="mt-1">
                  {template.origin === 'platform'
                    ? 'Published through the Appora administration console with an immutable version.'
                    : 'Built-in set versioned with the application release.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-1">
                {template.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[9px] text-[var(--muted-foreground)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </PanelBody>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
