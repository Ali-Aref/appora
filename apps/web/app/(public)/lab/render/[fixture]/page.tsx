import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Badge } from '@appora/ui';
import { fixtureById, getFixture } from '@appora/test-fixtures';
import { RenderLab } from '@/components/render-lab';

type PageProps = {
  params: Promise<{ fixture: string }>;
  searchParams: Promise<{ artboard?: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { fixture } = await params;
  const definition = fixtureById.get(fixture);
  return {
    title: definition ? `Render lab · ${definition.title}` : 'Render lab',
  };
}

export default async function RenderLabPage({ params, searchParams }: PageProps) {
  const { fixture: fixtureId } = await params;
  const query = await searchParams;
  if (!fixtureById.has(fixtureId)) notFound();
  const fixture = getFixture(fixtureId);
  const artboardIndex = Number.parseInt(query.artboard ?? '0', 10);

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-10">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2">
            <Badge variant="accent">Render lab</Badge>
            <span className="font-mono text-[10px] text-[var(--muted-foreground)]">
              {fixture.document.schemaVersion ? `schema v${fixture.document.schemaVersion}` : null}
            </span>
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
            {fixture.title}
          </h1>
          <p className="mt-2 text-[13px] leading-6 text-[var(--muted-foreground)]">
            {fixture.description}
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[10px] leading-5 text-[var(--muted-foreground)]">
          <p className="font-medium text-[var(--foreground)]">Same document as the worker</p>
          <p>Golden tests compare this browser output with headless renders.</p>
        </div>
      </div>

      <RenderLab fixtureId={fixtureId} initialArtboard={Number.isFinite(artboardIndex) ? artboardIndex : 0} />
    </div>
  );
}
