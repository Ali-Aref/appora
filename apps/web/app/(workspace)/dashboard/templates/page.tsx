import type { Metadata } from 'next';
import { requireUser } from '@/lib/server/session';
import { listApps } from '@/lib/server/services/apps';
import { listTemplates } from '@/lib/server/services/templates';
import { resolveWorkspace } from '@/lib/server/workspace';
import { TemplateGallery } from '@/components/templates/template-gallery';

export const metadata: Metadata = { title: 'Templates' };

export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ workspace?: string; template?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const workspace = await resolveWorkspace(user.id, params.workspace);
  const [templates, apps] = await Promise.all([
    listTemplates(user.id, workspace.id, { includeDrafts: true }),
    listApps(user.id, workspace.id),
  ]);

  return (
    <TemplateGallery
      workspaceId={workspace.id}
      apps={apps.map((app) => ({ id: app.id, name: app.name }))}
      initialTemplateId={params.template}
      templates={templates.map((template) => ({
        id: template.id,
        kind: template.kind,
        name: template.name,
        description: template.description,
        category: template.category,
        style: template.style,
        tags: template.tags,
        platforms: template.platforms,
        deviceFamilies: template.deviceFamilies,
        version: template.version,
        status: template.status,
        screenCount: template.screenCount,
        favorite: template.favorite,
        cover: template.cover,
      }))}
    />
  );
}
