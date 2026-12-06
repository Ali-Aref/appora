import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { StudioProvider } from '@/components/studio/studio-provider';
import { StudioWorkspace } from '@/components/studio/studio-workspace';
import { withPageAccess } from '@/lib/server/page-access';
import { requireUser } from '@/lib/server/session';
import { listProjectAssets } from '@/lib/server/services/assets';
import { listBrandKits } from '@/lib/server/services/brand-kits';
import { listWorkspaceFonts } from '@/lib/server/services/fonts';
import { getProjectDetail } from '@/lib/server/services/projects';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Project studio',
};

export default async function ProjectStudioPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ release?: string }>;
}) {
  const user = await requireUser();
  const { projectId } = await params;
  const { release: releaseId } = await searchParams;
  const detail = await withPageAccess(() => getProjectDetail(user.id, projectId, releaseId));
  if (!detail.release || !detail.revision) notFound();
  const [assets, brandKits, fonts] = await Promise.all([
    listProjectAssets(user.id, projectId),
    listBrandKits(user.id, detail.project.workspaceId),
    listWorkspaceFonts(user.id, detail.project.workspaceId),
  ]);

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
        brandKits: brandKits.map((kit) => ({
          id: kit.id,
          name: kit.name,
          description: kit.description,
          builtin: kit.builtin,
          tokens: kit.tokens,
          logoAssetId: kit.logoAssetId,
          appIconAssetId: kit.appIconAssetId,
          logoUrl: kit.logoAssetId ? `/api/v1/assets/${kit.logoAssetId}/content` : null,
          appIconUrl: kit.appIconAssetId ? `/api/v1/assets/${kit.appIconAssetId}/content` : null,
          fonts: kit.fonts,
        })),
        fonts: fonts.map((font) => ({
          id: font.id,
          family: font.family,
          weight: font.weight,
          style: font.style,
          contentUrl: font.contentUrl,
          mimeType: font.mimeType,
        })),
      }}
    >
      <StudioWorkspace />
    </StudioProvider>
  );
}
