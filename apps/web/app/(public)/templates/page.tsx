import type { Metadata } from 'next';
import { Badge } from '@appora/ui';
import { Layers3 } from 'lucide-react';
import { PublicTemplateGallery } from '@/components/templates/public-template-gallery';
import { getSessionUser } from '@/lib/server/session';
import { getContentBlock } from '@/lib/server/services/admin';
import { listPublicTemplates } from '@/lib/server/services/public-site';

export const metadata: Metadata = {
  title: 'Template gallery',
  description:
    'Browse reviewed multi-screen App Store and Google Play screenshot templates with editable layers, device frames and licensed artwork.',
  alternates: { canonical: '/templates' },
  openGraph: {
    title: 'Appora template gallery',
    description:
      'Reviewed multi-screen screenshot template sets for App Store and Google Play, ready to customise with real captures.',
    url: '/templates',
  },
};

export const dynamic = 'force-dynamic';

export default async function PublicTemplatesPage() {
  const [templates, user, announcement] = await Promise.all([
    listPublicTemplates(),
    getSessionUser(),
    getContentBlock('templates.announcement'),
  ]);
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-12">
      <div className="max-w-3xl">
        <Badge variant="accent" className="gap-1">
          <Layers3 aria-hidden className="size-3" /> {templates.length} reviewed sets
        </Badge>
        <h1 className="mt-4 text-balance text-4xl font-semibold tracking-[-0.04em] text-[var(--foreground)] sm:text-5xl">
          Start from a set that already understands the store.
        </h1>
        <p className="mt-4 text-[15px] leading-7 text-[var(--muted-foreground)]">
          Every template is a real, editable multi-screen document: ordered artboards,
          original-vector device frames, token-bound brand colours and labelled sample captures.
          Pick a set, replace the samples with your app, then export at exact store dimensions.
        </p>
        <p className="mt-3 text-[12px] leading-6 text-[var(--muted-foreground)]">
          Publishing dates and versions are immutable. A template update creates a new version; an
          existing project keeps the version it was created from.
        </p>
      </div>

      <div className="mt-10">
        <PublicTemplateGallery
          templates={templates.map((template) => ({
            id: template.id,
            slug: template.slug,
            name: template.name,
            description: template.description,
            category: template.category,
            style: template.style,
            tags: template.tags,
            platforms: template.platforms,
            deviceFamilies: template.deviceFamilies,
            screenCount: template.screenCount,
            version: template.version,
            license: template.license,
            origin: template.origin,
            cover: template.cover,
          }))}
          signedIn={Boolean(user)}
          announcement={announcement?.body ?? null}
        />
      </div>
    </div>
  );
}
