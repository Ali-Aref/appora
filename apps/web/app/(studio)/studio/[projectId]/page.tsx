import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { StudioProvider } from '@/components/studio/studio-provider';
import { StudioWorkspace } from '@/components/studio/studio-workspace';
import { withPageAccess } from '@/lib/server/page-access';
import { requireUser } from '@/lib/server/session';
import { listProjectAssets } from '@/lib/server/services/assets';
import { getProjectDetail } from '@/lib/server/services/projects';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Project studio',
};

export default async function ProjectStudioPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const user = await requireUser();
  const { projectId } = await params;
  const detail = await withPageAccess(() => getProjectDetail(user.id, projectId));
  if (!detail.release || !detail.revision) notFound();
  const assets = await listProjectAssets(user.id, projectId);

  return (
    <StudioProvider
      initial={{
        mode: 'project',
        project: {
          id: detail.project.id,
          name: detail.project.name,
          workspaceId: detail.project.workspaceId,
        },
        release: {
          id: detail.release.id,
          name: detail.release.name,
          version: detail.release.version,
        },
        document: detail.revision.document,
        revision: detail.revision.revision,
        assets: assets.map((asset) => ({
          id: asset.id,
          originalName: asset.originalName,
          width: asset.width,
          height: asset.height,
          contentUrl: asset.contentUrl,
          thumbnailUrl: asset.thumbnailUrl,
          kind: asset.kind,
        })),
      }}
    >
      <StudioWorkspace />
    </StudioProvider>
  );
}
